import {
  Check,
  Copy,
  ExternalLink,
  GitFork,
  Globe,
  Link2,
  Lock,
  Play,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildAbsolutePlayUrl,
  deleteFactoryRemix,
  fetchMyStudioCreations,
  shareOrCopyUrl,
  updateFactoryRemix,
  type StudioRemixSummary,
  type StudioVisibility,
} from '../../services/studio-creations';

type VisibilityFilter = 'all' | 'private' | 'friends' | 'public';

const VISIBILITY_OPTIONS: Array<{
  id: 'private' | 'friends' | 'public';
  label: string;
  hint: string;
  Icon: typeof Lock;
}> = [
  { id: 'private', label: 'Private', hint: 'Only you can play & edit', Icon: Lock },
  { id: 'friends', label: 'Friends', hint: 'Shareable link, hidden from feed', Icon: Link2 },
  { id: 'public', label: 'Public', hint: 'Live in feed, search & remixes', Icon: Globe },
];

export interface StudioMyCreationsPanelProps {
  onOpenRemixTab: (baseSlug?: string) => void;
  onCountChange?: (count: number) => void;
}

export function StudioMyCreationsPanel({
  onOpenRemixTab,
  onCountChange,
}: StudioMyCreationsPanelProps) {
  const [remixes, setRemixes] = useState<StudioRemixSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<VisibilityFilter>('all');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyStudioCreations();
      setRemixes(data.remixes);
      onCountChange?.(data.remixes.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your remixes.');
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const out = { all: remixes.length, private: 0, friends: 0, public: 0 };
    for (const r of remixes) {
      if (r.visibility === 'public') out.public += 1;
      else if (r.visibility === 'friends' || r.visibility === 'unlisted') out.friends += 1;
      else out.private += 1;
    }
    return out;
  }, [remixes]);

  const visibleRemixes = useMemo(() => {
    if (filter === 'all') return remixes;
    if (filter === 'friends') {
      return remixes.filter((r) => r.visibility === 'friends' || r.visibility === 'unlisted');
    }
    return remixes.filter((r) => r.visibility === filter);
  }, [remixes, filter]);

  const handleVisibilityChange = async (
    item: StudioRemixSummary,
    next: 'private' | 'friends' | 'public'
  ) => {
    if (item.visibility === next || busySlug === item.slug) return;
    setBusySlug(item.slug);
    try {
      const res = await updateFactoryRemix(item.slug, { visibility: next });
      setRemixes((prev) =>
        prev.map((r) =>
          r.slug === item.slug
            ? { ...r, visibility: res.visibility, feedUrl: res.feedUrl, updatedAt: Date.now() }
            : r
        )
      );
      flashToast(
        next === 'public'
          ? 'Now Public — live in the Feed!'
          : next === 'friends'
            ? 'Set to Friends / Link-only.'
            : 'Set to Private — only you can play.'
      );
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Could not update visibility.');
    } finally {
      setBusySlug(null);
    }
  };

  const handleCopy = async (item: StudioRemixSummary) => {
    const url = buildAbsolutePlayUrl(item.slug);
    const result = await shareOrCopyUrl({
      title: item.title,
      url,
      preferCopy: true,
    });
    if (result === 'copied') {
      setCopiedSlug(item.slug);
      flashToast('Play URL copied!');
      window.setTimeout(() => setCopiedSlug((prev) => (prev === item.slug ? null : prev)), 2000);
    }
  };

  const handleShare = async (item: StudioRemixSummary) => {
    const url = buildAbsolutePlayUrl(item.slug);
    const result = await shareOrCopyUrl({
      title: item.title,
      text: `Play my GamePad remix: ${item.title}`,
      url,
    });
    if (result === 'copied') {
      setCopiedSlug(item.slug);
      flashToast('Play URL copied to share!');
      window.setTimeout(() => setCopiedSlug((prev) => (prev === item.slug ? null : prev)), 2000);
    } else if (result === 'shared') {
      flashToast('Shared!');
    }
  };

  const handleDelete = async (slug: string) => {
    setBusySlug(slug);
    try {
      await deleteFactoryRemix(slug);
      setRemixes((prev) => {
        const next = prev.filter((r) => r.slug !== slug);
        onCountChange?.(next.length);
        return next;
      });
      setConfirmDeleteSlug(null);
      flashToast('Remix deleted.');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Failed to delete remix.');
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Creator Dashboard
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            My Remixes &amp; Creations
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Manage every remix you&apos;ve saved. New remixes start <strong className="text-slate-200">Private</strong> so you can test before sharing with <strong className="text-slate-200">Friends</strong> or publishing to the <strong className="text-slate-200">Public</strong> feed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onOpenRemixTab()}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Sparkles className="w-3.5 h-3.5" />
            New Remix
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200"
        >
          {toast}
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ['all', `All (${counts.all})`],
            ['private', `Private (${counts.private})`],
            ['friends', `Friends (${counts.friends})`],
            ['public', `Public (${counts.public})`],
          ] as Array<[VisibilityFilter, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              filter === id
                ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                : 'bg-[#101728] text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-[#101728] border border-white/10 animate-pulse"
            />
          ))}
        </div>
      ) : visibleRemixes.length === 0 ? (
        <div className="rounded-3xl bg-[#101728] border border-white/10 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-400/15 border border-cyan-400/30 mx-auto flex items-center justify-center text-cyan-300">
            <GitFork className="w-6 h-6" />
          </div>
          <h3 className="font-display text-lg font-extrabold text-white">
            {filter === 'all' ? 'No remixes yet' : `No ${filter} remixes`}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {filter === 'all'
              ? 'Remix Cat Jump or any Factory V2 game to tune physics, swap sprites, and share your own playable link.'
              : 'Switch the filter above or change visibility on any remix to see it here.'}
          </p>
          {filter === 'all' && (
            <button
              type="button"
              onClick={() => onOpenRemixTab('cat-jump')}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Remix Cat Jump →
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {visibleRemixes.map((item) => {
            const isBusy = busySlug === item.slug;
            const normVis: 'private' | 'friends' | 'public' =
              item.visibility === 'public'
                ? 'public'
                : item.visibility === 'friends' || item.visibility === 'unlisted'
                  ? 'friends'
                  : 'private';
            const playUrl = buildAbsolutePlayUrl(item.slug);
            const dateStr = item.updatedAt
              ? new Date(item.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })
              : '';

            return (
              <div
                key={item.slug}
                className="rounded-2xl bg-[#101728] border border-white/10 p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                        {item.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-0.5">
                        {item.parentSlug && (
                          <a
                            href={`/?remixedFrom=${encodeURIComponent(item.parentSlug)}`}
                            className="inline-flex items-center gap-1 text-cyan-300 hover:underline"
                          >
                            <GitFork className="w-3 h-3" />
                            From {item.parentSlug}
                          </a>
                        )}
                        <span>{item.playCount} plays</span>
                        <span>{item.remixCount} remixes</span>
                        {dateStr && <span>Updated {dateStr}</span>}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                        normVis === 'public'
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : normVis === 'friends'
                            ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                            : 'bg-slate-700/60 border-white/15 text-slate-300'
                      }`}
                    >
                      {normVis === 'friends' ? 'Friends / Link' : normVis}
                    </span>
                  </div>

                  {/* Shareable URL preview */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#0B1222] border border-white/10">
                    <code className="text-[11px] text-cyan-200 truncate flex-1">{playUrl}</code>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item)}
                      className="shrink-0 p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                      aria-label={`Copy URL for ${item.title}`}
                    >
                      {copiedSlug === item.slug ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Inline 3-tier visibility selector */}
                  <div
                    className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B1222] border border-white/10"
                    role="group"
                    aria-label={`Visibility for ${item.title}`}
                  >
                    {VISIBILITY_OPTIONS.map(({ id, label, hint, Icon }) => {
                      const active = normVis === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          title={hint}
                          disabled={isBusy}
                          onClick={() => void handleVisibilityChange(item, id)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-60 ${
                            active
                              ? id === 'public'
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                                : id === 'friends'
                                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                                  : 'bg-white/15 text-white border border-white/25'
                              : 'text-slate-400 hover:text-white border border-transparent'
                          }`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
                  <a
                    href={item.playUrl}
                    className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 no-underline"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleShare(item)}
                    className="px-3 py-1.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3 h-3" />
                    Share
                  </button>

                  {normVis === 'public' && (
                    <a
                      href={`/?g=${encodeURIComponent(item.slug)}`}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-bold inline-flex items-center gap-1 no-underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Feed
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenRemixTab(item.slug)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <GitFork className="w-3 h-3" />
                    Remix
                  </button>

                  {confirmDeleteSlug === item.slug ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(item.slug)}
                      className="ml-auto px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSlug(item.slug)}
                      className="ml-auto p-1.5 rounded-xl hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
