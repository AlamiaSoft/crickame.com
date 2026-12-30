import { Eye, Layers, Sparkles, Wand2 } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import {
  STUDIO_SPRITE_LIBRARY,
  type StudioSpriteEntry,
  type StudioSpriteRole,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';
import {
  AnimatedSpriteCastPicker,
  AnimatedSpriteThumbnail,
  type StudioAiQuotaStatus,
} from './AnimatedSpriteCastPicker';
import { StudioSpriteViewerModal } from './StudioSpriteViewerModal';

const StudioProceduralSpritesPanel = lazy(() =>
  import('./StudioProceduralSpritesPanel').then((m) => ({
    default: m.StudioProceduralSpritesPanel,
  }))
);

export interface StudioSpriteHubPanelProps {
  onUseInFactory?: (entry: StudioSpriteEntry) => void;
}

export function StudioSpriteHubPanel({ onUseInFactory }: StudioSpriteHubPanelProps) {
  const [subTab, setSubTab] = useState<'library' | 'procedural' | 'viewer' | 'create'>('library');
  const [roleFilter, setRoleFilter] = useState<'all' | StudioSpriteRole>('all');
  const [sprites, setSprites] = useState<StudioSpriteEntry[]>([...STUDIO_SPRITE_LIBRARY]);
  const [selectedSprite, setSelectedSprite] = useState<StudioSpriteEntry>(
    STUDIO_SPRITE_LIBRARY[0]!
  );
  const [remixReferenceSprite, setRemixReferenceSprite] = useState<StudioSpriteEntry | null>(null);
  const [quota, setQuota] = useState<StudioAiQuotaStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/factory/sprites`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { sprites?: StudioSpriteEntry[] } | null) => {
        if (!cancelled && Array.isArray(data?.sprites) && data.sprites.length > 0) {
          setSprites(data.sprites);
        }
      })
      .catch(() => {});

    void fetch(`${getApiBaseUrl()}/api/studio/ai/quota`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudioAiQuotaStatus | null) => {
        if (!cancelled && data?.sprites) setQuota(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const filtered =
    roleFilter === 'all' ? sprites : sprites.filter((s) => s.role === roleFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['library', `Sprite Library (${sprites.length})`],
              ['procedural', 'Procedural Sprites (17)'],
              ['viewer', 'Frame Inspector'],
              ['create', 'AI Generate & Upload'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                subTab === id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              {id === 'procedural' && <Sparkles className="w-3.5 h-3.5" />}
              {label}
            </button>
          ))}
        </div>

        {quota && (
          <div className="text-xs px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-slate-200 font-semibold">
            {quota.requiresSignIn
              ? 'Sign in with Google for 2 free AI sprites/day (20/day w/ Creator Pass)'
              : `${quota.sprites.remaining}/${quota.sprites.limit} AI sprites left today (${quota.tier.replace('_', ' ')})`}
          </div>
        )}
      </div>

      {subTab === 'library' && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            {(['all', 'hero', 'enemy'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                  roleFilter === r
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((sp) => (
              <div
                key={sp.slug}
                className="rounded-2xl bg-[#0D1528] border border-white/10 p-3.5 flex flex-col gap-3"
              >
                <div className="flex items-center gap-3">
                  <AnimatedSpriteThumbnail entry={sp} size={64} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-extrabold text-white truncate">
                        {sp.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-300 text-[10px] font-bold uppercase">
                        {sp.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {sp.cols}×{sp.rows} ({sp.frameW}×{sp.frameH}px) • {sp.author}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{sp.description}</p>
                <div className="mt-auto flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSprite(sp);
                      setSubTab('viewer');
                    }}
                    className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-cyan-300" />
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRemixReferenceSprite(sp);
                      setSubTab('create');
                    }}
                    className="py-2 px-2.5 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-400/30 text-indigo-100 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    title="Modify this sprite with AI (e.g. Astronaut Cat)"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
                    Remix AI
                  </button>
                  {onUseInFactory && (
                    <button
                      type="button"
                      onClick={() => onUseInFactory(sp)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      Use in Factory
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'procedural' && (
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-cyan-200">
              Loading Procedural Sprites Workbench...
            </div>
          }
        >
          <StudioProceduralSpritesPanel
            onUseBakedSprite={(entry) => onUseInFactory?.(entry)}
          />
        </Suspense>
      )}

      {subTab === 'viewer' && (
        <StudioSpriteViewerModal
          embedded
          sprites={sprites}
          spriteUrl={selectedSprite.atlasUrl}
          cols={selectedSprite.cols}
          rows={selectedSprite.rows}
          title={`${selectedSprite.name} — Frame Inspector`}
        />
      )}

      {subTab === 'create' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#0D1528] border border-cyan-400/20 p-4 space-y-2">
            <div className="text-sm font-extrabold inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              Describe &amp; Generate Hero or Enemy Sprites
            </div>
            <p className="text-xs text-slate-400">
              Free signed-in players receive <strong>2 AI sprites/day</strong>;{' '}
              <strong>Creator Pass (400 Coins)</strong> unlocks <strong>20/day</strong>. Newly
              generated sheets automatically join the Cast picker and Sprite Viewer.
            </p>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <AnimatedSpriteCastPicker
              role="hero"
              selectedAtlasUrl={selectedSprite.atlasUrl}
              referenceSprite={
                remixReferenceSprite && remixReferenceSprite.role !== 'enemy'
                  ? remixReferenceSprite
                  : null
              }
              onClearReferenceSprite={() => setRemixReferenceSprite(null)}
              onUseInFactory={onUseInFactory}
              onSelectSprite={(entry) => {
                setSelectedSprite(entry);
                setSprites((prev) =>
                  prev.some((p) => p.slug === entry.slug) ? prev : [entry, ...prev]
                );
              }}
              onInspectSprite={(entry) => {
                setSelectedSprite(entry);
                setSubTab('viewer');
              }}
            />
            <AnimatedSpriteCastPicker
              role="enemy"
              referenceSprite={
                remixReferenceSprite && remixReferenceSprite.role === 'enemy'
                  ? remixReferenceSprite
                  : null
              }
              onClearReferenceSprite={() => setRemixReferenceSprite(null)}
              onUseInFactory={onUseInFactory}
              onSelectSprite={(entry) => {
                setSelectedSprite(entry);
                setSprites((prev) =>
                  prev.some((p) => p.slug === entry.slug) ? prev : [entry, ...prev]
                );
              }}
              onInspectSprite={(entry) => {
                setSelectedSprite(entry);
                setSubTab('viewer');
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
