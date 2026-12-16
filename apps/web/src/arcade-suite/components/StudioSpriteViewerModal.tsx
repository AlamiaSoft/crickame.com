import { Pause, Play, RotateCcw, SkipForward, Sparkles, Upload, X } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  STUDIO_SPRITE_LIBRARY,
  type StudioHeroState,
  type StudioSpriteEntry,
} from '@crickiq/game-engine';

export interface StudioSpriteViewerModalProps {
  spriteUrl?: string;
  title?: string;
  cols?: number;
  rows?: number;
  embedded?: boolean;
  sprites?: readonly StudioSpriteEntry[];
  onClose?: () => void;
  onSelectSpriteUrl?: (nextUrl: string) => void;
}

const FRAME_METADATA: Array<{
  idx: number;
  label: string;
  state: StudioHeroState;
}> = [
  { idx: 0, label: 'Idle A', state: 'idle' },
  { idx: 1, label: 'Idle Bounce', state: 'idle' },
  { idx: 2, label: 'Jump Up', state: 'jump' },
  { idx: 3, label: 'Fall Down', state: 'fall' },
  { idx: 4, label: 'Claw Hang', state: 'claw_hang' },
  { idx: 5, label: 'Scramble', state: 'claw_hang' },
  { idx: 6, label: 'Tumble Spin', state: 'tumble' },
  { idx: 7, label: 'Victory', state: 'celebrate' },
];

const STATE_FRAMES: Record<'all' | StudioHeroState, number[]> = {
  all: [0, 1, 2, 3, 4, 5, 6, 7],
  idle: [0, 1],
  jump: [2],
  fall: [3],
  claw_hang: [4, 5],
  tumble: [6],
  celebrate: [7],
};

export function StudioSpriteViewerModal({
  spriteUrl: initialSpriteUrl = STUDIO_SPRITE_LIBRARY[0]?.atlasUrl ?? '/assets/sprites/cat-climber.png',
  title = 'Studio Sprite Sheet Viewer',
  cols = 4,
  rows = 2,
  embedded = false,
  sprites = STUDIO_SPRITE_LIBRARY,
  onClose,
  onSelectSpriteUrl,
}: StudioSpriteViewerModalProps) {
  const [activeSpriteUrl, setActiveSpriteUrl] = useState(initialSpriteUrl);
  useEffect(() => {
    setActiveSpriteUrl(initialSpriteUrl);
  }, [initialSpriteUrl]);
  const [imgMeta, setImgMeta] = useState<{ width: number; height: number; loaded: boolean }>({
    width: 0,
    height: 0,
    loaded: false,
  });
  const [filterState, setFilterState] = useState<'all' | StudioHeroState>('all');
  const [playing, setPlaying] = useState(true);
  const [fps, setFps] = useState(8);
  const [zoom, setZoom] = useState<1 | 2 | 4>(2);
  const [bgMode, setBgMode] = useState<'cosmic' | 'paper' | 'checker'>('cosmic');
  const [frameCursor, setFrameCursor] = useState(0);
  const [showGrid, setShowGrid] = useState(true);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const activeSequence = STATE_FRAMES[filterState];
  const currentFrameIdx = activeSequence[frameCursor % activeSequence.length] ?? 0;

  useEffect(() => {
    setImgMeta({ width: 0, height: 0, loaded: false });
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageRef.current = img;
      setImgMeta({ width: img.naturalWidth, height: img.naturalHeight, loaded: true });
    };
    img.src = activeSpriteUrl;
    return () => {
      imageRef.current = null;
    };
  }, [activeSpriteUrl]);

  useEffect(() => {
    if (!playing || activeSequence.length <= 1) return;
    const id = window.setInterval(() => {
      setFrameCursor((prev) => (prev + 1) % activeSequence.length);
    }, Math.max(40, Math.round(1000 / Math.max(1, fps))));
    return () => window.clearInterval(id);
  }, [playing, fps, activeSequence.length]);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !imgMeta.loaded) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (bgMode === 'cosmic') {
      ctx.fillStyle = '#091124';
      ctx.fillRect(0, 0, w, h);
    } else if (bgMode === 'paper') {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, w, h);
    } else {
      const tile = 14;
      for (let y = 0; y < h; y += tile) {
        for (let x = 0; x < w; x += tile) {
          ctx.fillStyle = ((x / tile + y / tile) | 0) % 2 === 0 ? '#1E293B' : '#334155';
          ctx.fillRect(x, y, tile, tile);
        }
      }
    }

    const cellW = img.naturalWidth / cols;
    const cellH = img.naturalHeight / rows;
    const col = currentFrameIdx % cols;
    const row = Math.floor(currentFrameIdx / cols);
    const drawSize = Math.min(w, h) * 0.42 * (zoom / 2);

    ctx.imageSmoothingEnabled = zoom < 4;
    ctx.drawImage(
      img,
      col * cellW,
      row * cellH,
      cellW,
      cellH,
      (w - drawSize) / 2,
      (h - drawSize) / 2,
      drawSize,
      drawSize
    );
  }, [imgMeta, currentFrameIdx, cols, rows, zoom, bgMode]);

  const handleUploadCustomSheet = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActiveSpriteUrl(reader.result);
        onSelectSpriteUrl?.(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const frameW = imgMeta.loaded ? Math.round(imgMeta.width / cols) : 0;
  const frameH = imgMeta.loaded ? Math.round(imgMeta.height / rows) : 0;

  const body = (
    <div
      className={
        embedded
          ? 'w-full bg-[#0D1528] border border-cyan-400/20 rounded-3xl p-4 sm:p-5 text-white'
          : 'w-full max-w-3xl bg-[#0D1528] border border-cyan-400/25 rounded-3xl p-4 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto text-white'
      }
    >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Studio Sprite Viewer
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold">{title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {imgMeta.loaded
                ? `${imgMeta.width}×${imgMeta.height}px (${cols}×${rows} grid • ${frameW}×${frameH}px/frame)`
                : 'Loading sprite atlas...'}
            </p>
            {sprites.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {sprites.map((sp) => (
                  <button
                    key={sp.slug}
                    type="button"
                    onClick={() => {
                      setActiveSpriteUrl(sp.atlasUrl);
                      onSelectSpriteUrl?.(sp.atlasUrl);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                      activeSpriteUrl === sp.atlasUrl
                        ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {sp.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Close sprite viewer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left: Live Animation Preview */}
          <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">
                Live Preview — Frame #{currentFrameIdx} (
                {FRAME_METADATA[currentFrameIdx]?.label ?? 'Custom'})
              </span>
              <div className="flex items-center gap-1">
                {(['cosmic', 'paper', 'checker'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBgMode(mode)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase cursor-pointer ${
                      bgMode === mode ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-center">
              <canvas
                ref={previewCanvasRef}
                width={260}
                height={200}
                className="rounded-xl border border-white/10 w-full max-w-[260px] h-auto"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-bold cursor-pointer"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setFrameCursor((prev) => (prev + 1) % activeSequence.length);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 font-semibold cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterState('all');
                    setFrameCursor(0);
                    setPlaying(true);
                  }}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
                  title="Reset cycle"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                {([1, 2, 4] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      zoom === z ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {z}×
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold w-14">FPS: {fps}</span>
              <input
                type="range"
                min={2}
                max={20}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="flex-1 accent-cyan-400"
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'idle', 'jump', 'fall', 'claw_hang', 'tumble', 'celebrate'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setFilterState(st);
                      setFrameCursor(0);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      filterState === st
                        ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Right: Full 4x2 Atlas Inspection + Hot-Swap */}
          <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-200">Full Atlas Sheet ({cols}×{rows})</span>
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(e) => setShowGrid(e.target.checked)}
                  className="accent-cyan-400"
                />
                Show Cell Grid
              </label>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#070B16]">
              <img src={activeSpriteUrl} alt={title} className="w-full h-auto block" />
              {showGrid && (
                <div
                  className="absolute inset-0 grid pointer-events-none"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: cols * rows }, (_, idx) => {
                    const active = idx === currentFrameIdx;
                    return (
                      <div
                        key={idx}
                        className={`border ${
                          active
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-cyan-300/25'
                        } flex items-start justify-between p-1`}
                      >
                        <span className="px-1 py-0.5 rounded bg-slate-950/80 text-[10px] font-mono text-cyan-200">
                          {idx}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {FRAME_METADATA.map((meta) => (
                <button
                  key={meta.idx}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setFilterState('all');
                    setFrameCursor(meta.idx);
                  }}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold text-left cursor-pointer border ${
                    currentFrameIdx === meta.idx
                      ? 'bg-cyan-400/20 border-cyan-400/60 text-white'
                      : 'bg-white/5 border-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="font-mono text-cyan-300">#{meta.idx}</div>
                  <div className="truncate">{meta.label}</div>
                </button>
              ))}
            </div>

            <label className="mt-auto inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-cyan-300" />
              Inspect Custom 4×2 Sprite (PNG/WebP)
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleUploadCustomSheet}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
  );

  if (embedded) return body;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-label="Studio Sprite Viewer"
    >
      {body}
    </div>
  );
}
