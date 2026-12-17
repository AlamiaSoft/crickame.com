import { Crown, Eye, ImagePlus, Layers, Loader2, Sparkles, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  STUDIO_SPRITE_LIBRARY,
  toGameSpecSpriteSheetConfig,
  type SpriteSheetConfig,
  type StudioSpriteEntry,
  type StudioSpriteRole,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';
import { uploadStudioSpriteAtlas } from '../game/arcadeLibraryClient';
import { composeAlignedAtlasCanvas, extractSpriteComponents, prepareSpriteMatte } from '../game/spriteProcessor';

export interface StudioAiQuotaStatus {
  tier: 'guest' | 'free' | 'creator_pass' | 'admin';
  requiresSignIn: boolean;
  hasCreatorPass: boolean;
  creatorPassPriceCoins: number;
  sprites: { used: number; limit: number; remaining: number };
}

export interface AnimatedSpriteCastPickerProps {
  role: 'hero' | 'enemy';
  selectedLabel?: string;
  selectedAtlasUrl?: string;
  referenceSprite?: StudioSpriteEntry | null;
  onClearReferenceSprite?: () => void;
  onUseInFactory?: (entry: StudioSpriteEntry) => void;
  onSelectSprite: (entry: StudioSpriteEntry, sheetConfig: SpriteSheetConfig) => void;
  onInspectSprite?: (entry: StudioSpriteEntry) => void;
}

async function extractFrame0PngDataUrl(
  atlasUrl: string,
  cols = 4,
  rows = 2
): Promise<string> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load base sprite for AI remix.'));
    img.src = atlasUrl;
  });
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const sw = Math.max(1, (img.naturalWidth || 256) / safeCols);
  const sh = Math.max(1, (img.naturalHeight || 128) / safeRows);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');
  const scale = Math.min(220 / sw, 220 / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(img, 0, 0, sw, sh, (256 - dw) / 2, (256 - dh) / 2, dw, dh);
  return canvas.toDataURL('image/png');
}

function packFactory4x2Atlas(
  prepared: HTMLCanvasElement,
  components: ReturnType<typeof extractSpriteComponents>,
  cellSize = 96
): HTMLCanvasElement {
  const packedRow = composeAlignedAtlasCanvas(prepared, components, { cellSize, paddingPx: 6 });
  const srcCols = Math.max(1, Math.round(packedRow.canvas.width / cellSize));
  const out = document.createElement('canvas');
  out.width = cellSize * 4;
  out.height = cellSize * 2;
  const ctx = out.getContext('2d');
  if (!ctx) return packedRow.canvas;

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const srcCol = (row * 4 + col) % srcCols;
      ctx.drawImage(
        packedRow.canvas,
        srcCol * cellSize,
        0,
        cellSize,
        cellSize,
        col * cellSize,
        row * cellSize,
        cellSize,
        cellSize
      );
    }
  }
  return out;
}

export function AnimatedSpriteThumbnail({
  entry,
  size = 56,
}: {
  entry: StudioSpriteEntry;
  size?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let disposed = false;
    let timerId = 0;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      const seq = entry.animations.idle ?? entry.animations.move ?? [0];
      const cellW = img.naturalWidth / Math.max(1, entry.cols);
      const cellH = img.naturalHeight / Math.max(1, entry.rows);
      let cursor = 0;

      const drawFrame = () => {
        if (disposed) return;
        const frameIdx = seq[cursor % seq.length] ?? 0;
        cursor += 1;
        const col = frameIdx % entry.cols;
        const row = Math.floor(frameIdx / entry.cols);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
          img,
          col * cellW,
          row * cellH,
          cellW,
          cellH,
          4,
          4,
          canvas.width - 8,
          canvas.height - 8
        );
      };

      drawFrame();
      if (seq.length > 1) {
        timerId = window.setInterval(drawFrame, Math.max(110, Math.round(1000 / Math.min(8, entry.fps || 6))));
      }
    };
    img.src = entry.atlasUrl;

    return () => {
      disposed = true;
      if (timerId) window.clearInterval(timerId);
    };
  }, [entry]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="rounded-lg bg-[#091124] border border-white/10 shrink-0"
    />
  );
}

export function AnimatedSpriteCastPicker({
  role,
  selectedLabel,
  selectedAtlasUrl,
  referenceSprite,
  onClearReferenceSprite,
  onUseInFactory,
  onSelectSprite,
  onInspectSprite,
}: AnimatedSpriteCastPickerProps) {
  const [sprites, setSprites] = useState<StudioSpriteEntry[]>([...STUDIO_SPRITE_LIBRARY]);
  const [quota, setQuota] = useState<StudioAiQuotaStatus | null>(null);
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<'cosmic3d' | 'pixel' | 'chibi' | 'vector'>('cosmic3d');
  const [busy, setBusy] = useState(false);
  const [uploadedRefDataUrl, setUploadedRefDataUrl] = useState<string | null>(null);
  const [uploadedRefName, setUploadedRefName] = useState<string | null>(null);
  const [lastGeneratedEntry, setLastGeneratedEntry] = useState<StudioSpriteEntry | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'ok' | 'warn' | 'upgrade' } | null>(
    null
  );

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
        if (!cancelled && data?.sprites) {
          setQuota(data);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleSprites = sprites.filter(
    (s) => s.role === (role as StudioSpriteRole) || (role === 'hero' && s.slug === 'cat-climber')
  );

  const handleReferenceFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedRefDataUrl(reader.result);
        setUploadedRefName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const clearAllReference = () => {
    setUploadedRefDataUrl(null);
    setUploadedRefName(null);
    onClearReferenceSprite?.();
  };

  const hasReference = Boolean(uploadedRefDataUrl || referenceSprite);

  const handleGenerateInline = async () => {
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setStatusMsg({ text: 'Describe your sprite in at least 3 characters.', tone: 'warn' });
      return;
    }

    setBusy(true);
    setStatusMsg(null);
    setLastGeneratedEntry(null);
    try {
      let referenceImageDataUrl: string | undefined;
      if (uploadedRefDataUrl) {
        referenceImageDataUrl = uploadedRefDataUrl;
      } else if (referenceSprite) {
        referenceImageDataUrl = await extractFrame0PngDataUrl(
          referenceSprite.atlasUrl,
          referenceSprite.cols,
          referenceSprite.rows
        );
      }

      const genRes = await fetch(`${getApiBaseUrl()}/api/studio/ai/sprite`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${role === 'hero' ? 'Hero character' : 'Enemy creature'}: ${cleanPrompt}`,
          style,
          frameCount: 4,
          ...(referenceImageDataUrl ? { referenceImageDataUrl } : {}),
        }),
      });
      const genData = (await genRes.json().catch(() => ({}))) as {
        dataUrl?: string;
        error?: string;
        requiresSignIn?: boolean;
        requiresUpgrade?: boolean;
        quota?: StudioAiQuotaStatus['sprites'];
      };

      if (!genRes.ok) {
        setStatusMsg({
          text: genData.error || 'Could not generate sprite.',
          tone: genData.requiresUpgrade ? 'upgrade' : 'warn',
        });
        return;
      }

      if (genData.quota) {
        setQuota((prev) => (prev ? { ...prev, sprites: genData.quota! } : prev));
      }

      if (!genData.dataUrl) {
        setStatusMsg({ text: 'AI returned empty sprite image.', tone: 'warn' });
        return;
      }

      // Clean matte background + slice & pack via existing spriteProcessor pipeline
      const rawImg = new Image();
      rawImg.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        rawImg.onload = () => resolve();
        rawImg.onerror = () => reject(new Error('Failed to decode generated sprite.'));
        rawImg.src = genData.dataUrl!;
      });

      const prepared = prepareSpriteMatte(rawImg, { mode: 'flood_edge' });
      const components = extractSpriteComponents(prepared, { mode: 'grid_uniform', gridCols: 4 });
      const atlasCanvas = packFactory4x2Atlas(prepared, components, 96);
      const webpUrl = atlasCanvas.toDataURL('image/webp', 0.9);
      const uploaded = await uploadStudioSpriteAtlas({
        dataUrl: webpUrl,
        width: atlasCanvas.width,
        height: atlasCanvas.height,
        author: 'Creator',
      });

      const cleanTitle = cleanPrompt.slice(0, 24);
      const createdEntry: StudioSpriteEntry = {
        id: uploaded.id,
        slug: uploaded.id,
        name: cleanTitle,
        role,
        description: referenceImageDataUrl
          ? `AI remixed ${style} ${role} sprite`
          : `AI generated ${style} ${role} sprite`,
        tags: ['ai', role, style],
        atlasUrl: uploaded.url,
        cols: 4,
        rows: 2,
        frameW: 96,
        frameH: 96,
        fps: 8,
        byteSize: uploaded.byteSize,
        animations: { idle: [0, 1], move: [0, 1, 2, 3], action: [4, 5, 6, 7] },
        author: 'You',
        source: 'user',
      };

      setSprites((prev) => [createdEntry, ...prev]);
      setLastGeneratedEntry(createdEntry);
      onSelectSprite(createdEntry, toGameSpecSpriteSheetConfig(createdEntry));
      setPrompt('');
      setStatusMsg({
        text: referenceImageDataUrl
          ? `Remixed & packed 4×2 "${cleanTitle}"!`
          : `Generated & equipped 4×2 "${cleanTitle}"!`,
        tone: 'ok',
      });
    } catch (err) {
      setStatusMsg({
        text: err instanceof Error ? err.message : 'Sprite generation error.',
        tone: 'warn',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-cyan-500/20 bg-[#0D1528]/90 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          Animated {role === 'hero' ? 'Hero' : 'Enemy'} Sprites ({visibleSprites.length})
        </span>
        {quota && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-slate-200">
            {quota.hasCreatorPass ? <Crown className="w-3 h-3 text-amber-300" /> : null}
            {quota.requiresSignIn
              ? 'Sign in: 2 free AI sprites/day'
              : `${quota.sprites.remaining}/${quota.sprites.limit} AI sprites left today`}
          </span>
        )}
      </div>

      {visibleSprites.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {visibleSprites.map((sp) => {
            const active =
              selectedAtlasUrl === sp.atlasUrl ||
              selectedLabel?.toLowerCase() === sp.name.toLowerCase();
            return (
              <div
                key={sp.slug}
                className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-white/10 bg-slate-950/60 hover:border-cyan-400/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSprite(sp, toGameSpecSpriteSheetConfig(sp))}
                  className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                >
                  <AnimatedSpriteThumbnail entry={sp} size={48} />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">{sp.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {sp.cols}×{sp.rows} animated • {sp.author}
                    </div>
                  </div>
                </button>
                {onInspectSprite && (
                  <button
                    type="button"
                    onClick={() => onInspectSprite(sp)}
                    className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-cyan-200 cursor-pointer"
                    title="Inspect frames in Sprite Viewer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-[11px] text-slate-400">
          No animated {role} sprites saved yet — generate one below or pick a quick preset!
        </div>
      )}

      {/* Reference Sprite Banner for Image-to-Image Remix */}
      {hasReference && (
        <div className="rounded-xl bg-indigo-500/15 border border-indigo-400/35 px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {uploadedRefDataUrl ? (
              <img
                src={uploadedRefDataUrl}
                alt="Reference sprite"
                className="w-9 h-9 rounded-lg object-contain bg-[#091124] border border-white/15 shrink-0"
              />
            ) : referenceSprite ? (
              <AnimatedSpriteThumbnail entry={referenceSprite} size={36} />
            ) : null}
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
                Remixing Base Sprite (Image-to-Image)
              </div>
              <div className="text-xs font-bold text-white truncate">
                {uploadedRefName || referenceSprite?.name || 'Custom reference'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={clearAllReference}
            className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
            title="Clear reference sprite"
            aria-label="Clear reference sprite"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Inline Prompt-to-Sprite Generator gated by Creator Pass / daily quota */}
      <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            hasReference
              ? 'Describe changes (e.g. astronaut cat with helmet & jetpack)...'
              : `Describe custom ${role} sprite (e.g. ninja fox with scarf)...`
          }
          className="flex-1 min-w-[160px] rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
        />
        <label
          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          title="Attach an existing sprite/image as AI reference"
        >
          <ImagePlus className="w-3.5 h-3.5 text-indigo-300" />
          <span className="hidden sm:inline">Ref</span>
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={handleReferenceFileChange}
            className="hidden"
          />
        </label>
        <select
          value={style}
          onChange={(e) => setStyle(e.target.value as typeof style)}
          className="rounded-lg bg-slate-950 border border-white/15 px-2 py-1.5 text-xs text-slate-200"
        >
          <option value="cosmic3d">Luminous 3D</option>
          <option value="pixel">Pixel Art</option>
          <option value="chibi">Chibi</option>
          <option value="vector">Vector</option>
        </select>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGenerateInline()}
          className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {hasReference ? 'Remix AI' : 'Generate'}
        </button>
      </div>

      {statusMsg && (
        <div
          className={`text-[11px] px-2.5 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-2 ${
            statusMsg.tone === 'ok'
              ? 'bg-emerald-500/15 text-emerald-300'
              : statusMsg.tone === 'upgrade'
                ? 'bg-amber-500/15 text-amber-200'
                : 'bg-rose-500/15 text-rose-200'
          }`}
        >
          <span>{statusMsg.text}</span>
          {statusMsg.tone === 'ok' && lastGeneratedEntry && onUseInFactory && (
            <button
              type="button"
              onClick={() => onUseInFactory(lastGeneratedEntry)}
              className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Layers className="w-3 h-3" />
              Use in Factory
            </button>
          )}
          {statusMsg.tone === 'upgrade' && (
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold shrink-0">
              Creator Pass · 400 Coins
            </span>
          )}
        </div>
      )}
    </div>
  );
}
