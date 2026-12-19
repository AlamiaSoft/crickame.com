import { useMemo, useState } from 'react';
import {
  ASSET_BACKEND_OPTIONS,
  compileVisualAssetPrompt,
  STUDIO_VISUAL_IDENTITIES,
  VISUAL_ASSET_RECIPES,
  type VisualAssetRecipeKind,
} from '@crickiq/game-engine';
import { Check, Copy, Cpu, Palette, Sparkles } from 'lucide-react';

export function VisualIdentityComposer() {
  const [selectedGameId, setSelectedGameId] = useState<string>('critterlink');
  const [recipe, setRecipe] = useState<VisualAssetRecipeKind>('expression_strip');
  const [subject, setSubject] = useState<string>('Pip the Woodland Fox wearing a tiny coral scarf');
  const [copied, setCopied] = useState<'pos' | 'neg' | 'cli' | null>(null);

  const identity = useMemo(
    () => STUDIO_VISUAL_IDENTITIES.find((v) => v.gameId === selectedGameId) ?? STUDIO_VISUAL_IDENTITIES[0]!,
    [selectedGameId]
  );

  const compiled = useMemo(
    () =>
      compileVisualAssetPrompt({
        identity,
        recipe,
        subject: subject.trim() || identity.title,
      }),
    [identity, recipe, subject]
  );

  const cliCmd = `node tools/visual-studio/asset-pipeline.mjs --mode=compile --game=${identity.gameId} --recipe=${recipe} --subject="${(subject.trim() || identity.title).replace(/"/g, '')}"`;

  const copyText = (kind: 'pos' | 'neg' | 'cli', text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1400);
  };

  return (
    <section
      data-testid="visual-identity-composer"
      className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0F1B2E]/95 to-[#12192A]/95 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-emerald-300">
            <Palette className="w-3.5 h-3.5" />
            Game Visual Studio · Art Bibles &amp; Prompt Recipes
          </div>
          <h3 className="font-display text-lg font-extrabold text-white mt-0.5">
            Visual Identity Composer
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
            Every game owns its own art direction, palette, and avoid-list. Compile one consistent prompt for your local GTX 1080 Ti (ComfyUI FP16), Ollama, or Nano Banana.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/90 border border-white/10 text-[10px] font-mono text-cyan-300">
          <Cpu className="w-3.5 h-3.5" />
          GTX 1080 Ti · 11 GB FP16
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-bold text-slate-300">Game Visual Identity</span>
          <select
            aria-label="Game Visual Identity"
            value={selectedGameId}
            onChange={(e) => setSelectedGameId(e.target.value)}
            className="w-full h-9 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-xs font-semibold text-white outline-none focus:border-cyan-400"
          >
            {STUDIO_VISUAL_IDENTITIES.map((v) => (
              <option key={v.id} value={v.gameId}>
                {v.title} — {v.artDirectionLabel}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-bold text-slate-300">Asset Recipe</span>
          <select
            aria-label="Asset Recipe"
            value={recipe}
            onChange={(e) => setRecipe(e.target.value as VisualAssetRecipeKind)}
            className="w-full h-9 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-xs font-semibold text-white outline-none focus:border-cyan-400"
          >
            {VISUAL_ASSET_RECIPES.map((r) => (
              <option key={r.kind} value={r.kind}>
                {r.label} ({r.defaultSize.width}×{r.defaultSize.height})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-bold text-slate-300">Subject / Asset Brief</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Describe character, tile, or backdrop..."
            className="w-full h-9 px-2.5 rounded-xl bg-slate-900/90 border border-white/15 text-xs text-white outline-none focus:border-cyan-400"
          />
        </label>
      </div>

      {/* Swatches & Approved Assets Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-400 font-semibold">Palette:</span>
          {Object.entries(identity.palette).map(([k, hex]) => (
            <span
              key={k}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/80 border border-white/10 font-mono text-[10px] text-slate-200"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: hex }} />
              {k} {hex}
            </span>
          ))}
        </div>
        <div className="text-[10px] font-mono text-emerald-300">
          <Sparkles className="w-3 h-3 inline mr-1" />
          {ASSET_BACKEND_OPTIONS.length} backends · {identity.approvedAssets.length} approved refs
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
              Compiled Positive Prompt
            </span>
            <button
              type="button"
              onClick={() => copyText('pos', compiled.positivePrompt)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-white cursor-pointer"
            >
              {copied === 'pos' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copied === 'pos' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300 font-mono max-h-24 overflow-y-auto">
            {compiled.positivePrompt}
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/75 border border-white/10 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
              Negative Prompt (Avoid List)
            </span>
            <button
              type="button"
              onClick={() => copyText('cli', cliCmd)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-[10px] font-bold text-emerald-200 cursor-pointer"
            >
              {copied === 'cli' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied === 'cli' ? 'CLI Copied' : 'Copy Local GPU CLI'}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400 font-mono max-h-14 overflow-y-auto">
            {compiled.negativePrompt}
          </p>
          <div className="text-[10px] font-mono text-amber-300/90 pt-1 border-t border-white/10">
            ComfyUI: {compiled.comfySettings.precision.toUpperCase()} · {compiled.comfySettings.sampler}/{compiled.comfySettings.scheduler} · {compiled.comfySettings.steps} steps · CFG {compiled.comfySettings.cfg} · {compiled.recommendedSize.width}×{compiled.recommendedSize.height}
          </div>
        </div>
      </div>
    </section>
  );
}
