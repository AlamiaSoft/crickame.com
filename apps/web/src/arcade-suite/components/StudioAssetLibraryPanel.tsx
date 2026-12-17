import { useMemo, useState } from 'react';
import {
  listStudioEntities,
  STUDIO_ENTITY_REGISTRY,
  type StudioEntityAsset,
  type StudioSpriteEntry,
} from '@crickiq/game-engine';
import { EditabilityPill } from './StudioSharedVisuals';
import { StudioSpriteHubPanel } from './StudioSpriteHubPanel';

export interface StudioAssetLibraryPanelProps {
  initialSubTab?: 'all' | 'sheets' | 'objects' | 'materials';
  onUseSpriteInFactory: (entry: StudioSpriteEntry) => void;
  onOpenImports: () => void;
}

export function StudioAssetLibraryPanel({
  initialSubTab = 'all',
  onUseSpriteInFactory,
  onOpenImports,
}: StudioAssetLibraryPanelProps) {
  const [subTab, setSubTab] = useState<'all' | 'sheets' | 'objects' | 'materials'>(
    initialSubTab
  );
  const [query, setQuery] = useState('');
  const [editFilter, setEditFilter] = useState('all');
  const [selectedAsset, setSelectedAsset] = useState<StudioEntityAsset | null>(
    () => STUDIO_ENTITY_REGISTRY[0] ?? null
  );

  const filtered = useMemo(
    () =>
      listStudioEntities({
        kind:
          subTab === 'objects'
            ? 'objects'
            : subTab === 'materials'
              ? 'materials'
              : 'all',
        editability: editFilter,
        query,
      }),
    [subTab, editFilter, query]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Unified Entities, Sprites &amp; 3D Materials
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Asset Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Animated sprite sheets, Tiny Horde SVG fighters, Arcade-3D glass &amp; PBR materials, pool cue skins, and harvested game elements with full source provenance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImports}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Migration inventory
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sheets')}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            + Sprite Studio &amp; AI Gen
          </button>
        </div>
      </div>

      {/* Subtabs */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">
        {(
          [
            ['all', `All assets (${STUDIO_ENTITY_REGISTRY.length})`],
            ['sheets', 'Sprites & AI Generator'],
            ['materials', '3D Materials & Skins'],
            ['objects', 'Objects & Game Props'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              subTab === id
                ? 'border-cyan-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Embedded Sprite Hub (Frame Inspector + Inline AI Sprite Generator) */}
      {subTab === 'sheets' ? (
        <StudioSpriteHubPanel onUseInFactory={onUseSpriteInFactory} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search assets, source game, or material..."
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 min-w-[220px]"
            />
            <select
              aria-label="Filter assets by editability"
              value={editFilter}
              onChange={(e) => setEditFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
            >
              <option value="all">All editability</option>
              <option value="native_editable">Native editable</option>
              <option value="adapted_editable">Adapted editable</option>
              <option value="reference_only">Reference only</option>
            </select>
            <span className="ml-auto text-xs font-bold text-slate-400">
              {filtered.length} assets
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filtered.map((item) => {
              const active = selectedAsset?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedAsset(item)}
                  className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                    active ? 'border-cyan-400 ring-1 ring-cyan-400/30' : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div
                    className="h-24 flex items-center justify-center p-2 border-b border-white/10"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${item.swatchHex}33, #0B1222 72%)`,
                    }}
                  >
                    {item.atlasUrl && item.kind === 'svg_actor' ? (
                      <img
                        src={item.atlasUrl}
                        alt={item.name}
                        className="w-14 h-14 object-contain"
                      />
                    ) : item.atlasUrl ? (
                      <div
                        className="w-14 h-14 bg-no-repeat"
                        style={{
                          backgroundImage: `url("${item.atlasUrl}")`,
                          backgroundSize: '400% 200%',
                          backgroundPosition: '0% 0%',
                        }}
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-2xl border border-white/25 shadow-lg"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatchHex}, ${item.secondaryHex || '#0F172A'})`,
                        }}
                      />
                    )}
                  </div>
                  <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-white truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        {item.sourceGameName} · {item.role}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <EditabilityPill editability={item.editability} />
                      <span className="text-[10px] font-mono text-slate-400">
                        v{item.version}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedAsset && (
            <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                  Selected Asset
                </div>
                <div className="font-bold text-white mt-0.5">{selectedAsset.name}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{selectedAsset.description}</div>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                  Source Provenance
                </div>
                <div className="font-bold text-white mt-0.5">{selectedAsset.sourceGameName}</div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  {selectedAsset.id}@v{selectedAsset.version}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                  Compatibility
                </div>
                <div className="font-bold text-white mt-0.5">
                  {selectedAsset.renderTargets.join(' · ')}
                </div>
                <div className="mt-1">
                  <EditabilityPill editability={selectedAsset.editability} />
                </div>
              </div>
              <div className="flex items-center justify-end">
                {selectedAsset.kind === 'sprite_sheet' && (
                  <button
                    type="button"
                    onClick={() => setSubTab('sheets')}
                    className="px-3.5 py-2 rounded-xl bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Open in Frame Inspector
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
