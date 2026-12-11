import {
  Copy,
  Download,
  Eraser,
  FlipHorizontal2,
  Grid,
  PaintBucket,
  Pause,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { getApiBaseUrl } from '../../services/storage';
import {
  generateAiSpriteStrip,
  uploadStudioSpriteAtlas,
} from '../game/arcadeLibraryClient';
import type { GameSpecV1, SpriteSheetConfig } from '../game/gameSpec';
import type { StudioDraftState } from '../game/liveDraftSynthesizer';
import {
  composeAlignedAtlasCanvas,
  composePixelFramesToAtlas,
  composeSingleSpriteAnimatedWalkAtlas,
  extractSpriteComponents,
  prepareSpriteMatte,
  type SpriteMatteMode,
  type SpriteSliceMode,
} from '../game/spriteProcessor';

interface SpriteCreatorPanelProps {
  draft: StudioDraftState;
  activeSpec: GameSpecV1;
  onUpdateDraft: (patch: Partial<StudioDraftState>) => void;
  onExtractModularAsset: (kind: 'hero' | 'enemy', action: 'save' | 'export') => void;
}

type InputMode = 'pixel' | 'upload' | 'ai';
type PixelTool = 'brush' | 'eraser' | 'fill';
type PixelGrid = Array<Array<string | null>>;

const GRID_SIZE = 16;

const PALETTE = [
  '#F8FAFC',
  '#0F172A',
  '#EF4444',
  '#F97316',
  '#FACC15',
  '#22C55E',
  '#06B6D4',
  '#3B82F6',
  '#A855F7',
  '#EC4899',
  '#94A3B8',
  '#78350F',
];

const COSMIC_BRAND_PALETTE = [
  '#FFFFFF',
  '#7CEEFF',
  '#2BE4FF',
  '#1D6EFF',
  '#4F86F7',
  '#E88CFF',
  '#B24BF3',
  '#FFE074',
  '#FFB81C',
  '#34D399',
  '#F43F5E',
  '#07090F',
];

function createEmptyGrid(): PixelGrid {
  return Array.from({ length: GRID_SIZE }, () => Array<string | null>(GRID_SIZE).fill(null));
}

function cloneGrid(grid: PixelGrid): PixelGrid {
  return grid.map((row) => [...row]);
}

function buildPatternGrid(rows: string[], map: Record<string, string | null>): PixelGrid {
  const g = createEmptyGrid();
  for (let y = 0; y < Math.min(GRID_SIZE, rows.length); y++) {
    const line = rows[y] ?? '';
    for (let x = 0; x < Math.min(GRID_SIZE, line.length); x++) {
      const ch = line[x]!;
      g[y]![x] = map[ch] ?? null;
    }
  }
  return g;
}

function buildPresetFrames(preset: 'knight' | 'slime' | 'starfighter'): PixelGrid[] {
  if (preset === 'slime') {
    const c = { '.': null, G: '#22C55E', L: '#86EFAC', D: '#15803D', E: '#0F172A', W: '#FFFFFF' };
    const f1 = buildPatternGrid(
      [
        '................',
        '................',
        '................',
        '................',
        '......GGGG......',
        '....GGGGGGGG....',
        '...GGGLLGGGGG...',
        '..GGLLGGGGGGGG..',
        '..GGGGEGGGEGGG..',
        '.GGGGGWGGGWGGGG.',
        '.GGGGGGGGGGGGGG.',
        '.GGGGGGGGGGGGGG.',
        '.DDDDDDDDDDDDDD.',
        '..DDDDDDDDDDDD..',
        '................',
        '................',
      ],
      c
    );
    const f2 = buildPatternGrid(
      [
        '................',
        '................',
        '......GGGG......',
        '....GGGGGGGG....',
        '...GGGLLGGGGG...',
        '..GGLLGGGGGGGG..',
        '..GGGGEGGGEGGG..',
        '..GGGGWGGGWGGG..',
        '..GGGGGGGGGGGG..',
        '...GGGGGGGGGG...',
        '...DDDDDDDDDD...',
        '....DDDDDDDD....',
        '................',
        '................',
        '................',
        '................',
      ],
      c
    );
    return [f1, f2];
  }

  if (preset === 'starfighter') {
    const c = { '.': null, B: '#38BDF8', W: '#E0F2FE', D: '#0284C7', F: '#FACC15', R: '#F97316' };
    const f1 = buildPatternGrid(
      [
        '.......BB.......',
        '......BWWB......',
        '......BWWB......',
        '.....BBBBBB.....',
        '.....BWWWWB.....',
        '...BBBBBBBBBB...',
        '..BBBDDDDDDBBB..',
        '.BBDDDDDDDDDDBB.',
        'BBDDDBBBBBBDDDBB',
        'B....BBBBBB....B',
        '......FFFF......',
        '......RRRR......',
        '.......RR.......',
        '................',
        '................',
        '................',
      ],
      c
    );
    const f2 = cloneGrid(f1);
    f2[12]![7] = '#FACC15';
    f2[13]![7] = '#F97316';
    return [f1, f2];
  }

  // Knight default
  const c = { '.': null, S: '#E2E8F0', C: '#06B6D4', D: '#334155', Y: '#FACC15', B: '#94A3B8' };
  const f1 = buildPatternGrid(
    [
      '.......YY.......',
      '.....SSSSSS.....',
      '....SSSSSSSS....',
      '....SSDDDDSS....',
      '....SSCCCCSS....',
      '.....SSSSSS.....',
      '....BBBBBBBB....',
      '...BBCCCCCCBB...',
      '...BBCCCCCCBB...',
      '....BBBBBBBB....',
      '.....DD..DD.....',
      '.....DD..DD.....',
      '....SSS..SSS....',
      '................',
      '................',
      '................',
    ],
    c
  );
  const f2 = buildPatternGrid(
    [
      '................',
      '.......YY.......',
      '.....SSSSSS.....',
      '....SSSSSSSS....',
      '....SSDDDDSS....',
      '....SSCCCCSS....',
      '.....SSSSSS.....',
      '....BBBBBBBB....',
      '...BBCCCCCCBB...',
      '...BBCCCCCCBB...',
      '....BBBBBBBB....',
      '....DD....DD....',
      '...SSS....SSS...',
      '................',
      '................',
      '................',
    ],
    c
  );
  return [f1, f2];
}

function resolvePreviewUrl(url: string): string {
  if (url.startsWith('/api/')) {
    return `${getApiBaseUrl()}${url}`;
  }
  return url;
}

export function SpriteCreatorPanel({
  draft,
  activeSpec,
  onUpdateDraft,
  onExtractModularAsset,
}: SpriteCreatorPanelProps) {
  const [role, setRole] = useState<'hero' | 'enemy'>('hero');
  const [mode, setMode] = useState<InputMode>('pixel');

  // Pixel Editor State
  const [frames, setFrames] = useState<PixelGrid[]>(() => buildPresetFrames('knight'));
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [tool, setTool] = useState<PixelTool>('brush');
  const [color, setColor] = useState('#06B6D4');
  const [mirrorX, setMirrorX] = useState(true);
  const [onionSkin, setOnionSkin] = useState(true);
  const [isDrawing, setIsDrawing] = useState(false);

  // Upload & AI Sheet Slicer State
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [matteMode, setMatteMode] = useState<SpriteMatteMode>('auto-corner');
  const [chromaHex, setChromaHex] = useState('#FF00FF');
  const [tolerance, setTolerance] = useState(38);
  const [sliceMode, setSliceMode] = useState<SpriteSliceMode>('connected');
  const [gridCols, setGridCols] = useState(4);
  const [pixelated, setPixelated] = useState(true);
  const [autoAnimateSingle, setAutoAnimateSingle] = useState(true);
  const [fps, setFps] = useState(8);
  const [detectedCount, setDetectedCount] = useState<number>(0);

  // AI Sprite Generator State
  const [aiPrompt, setAiPrompt] = useState('cute cyber fox ninja running');
  const [aiStyle, setAiStyle] = useState<'pixel' | 'vector' | 'chibi' | 'cosmic3d'>('cosmic3d');
  const [aiFrames, setAiFrames] = useState(4);
  const [aiRefDataUrl, setAiRefDataUrl] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  // Shared preview + upload status
  const [playingPreview, setPlayingPreview] = useState(true);
  const [previewTick, setPreviewTick] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewImgRef = useRef<HTMLImageElement | null>(null);
  const loadedPreviewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const aiRefInputRef = useRef<HTMLInputElement | null>(null);

  const activeSheet: SpriteSheetConfig | undefined =
    role === 'hero'
      ? draft.customPlayerSpriteSheet ?? activeSpec.visuals.playerSpriteSheet
      : draft.customHazardSpriteSheet ?? activeSpec.visuals.hazardSpriteSheet;

  const setRoleSheet = (sheet: SpriteSheetConfig | undefined) => {
    if (role === 'hero') {
      onUpdateDraft({ customPlayerSpriteSheet: sheet });
    } else {
      onUpdateDraft({ customHazardSpriteSheet: sheet });
    }
  };

  // Animation loop for live sprite preview canvas
  useEffect(() => {
    if (!playingPreview) return;
    const ms = Math.max(45, Math.round(1000 / Math.max(1, fps)));
    const timer = window.setInterval(() => {
      setPreviewTick((t) => t + 1);
    }, ms);
    return () => window.clearInterval(timer);
  }, [playingPreview, fps]);

  // Draw activeSpriteSheet frame onto preview canvas
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle checkerboard
    const cell = 8;
    for (let y = 0; y < canvas.height; y += cell) {
      for (let x = 0; x < canvas.width; x += cell) {
        ctx.fillStyle = ((x / cell + y / cell) & 1) === 0 ? '#0F172A' : '#162033';
        ctx.fillRect(x, y, cell, cell);
      }
    }

    if (!activeSheet || activeSheet.frames.length === 0) return;

    const resolvedUrl = resolvePreviewUrl(activeSheet.atlasUrl);
    if (loadedPreviewUrlRef.current !== resolvedUrl) {
      loadedPreviewUrlRef.current = resolvedUrl;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        previewImgRef.current = img;
        setPreviewTick((t) => t + 1);
      };
      img.src = resolvedUrl;
      previewImgRef.current = img;
    }

    const img = previewImgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const frame = activeSheet.frames[previewTick % activeSheet.frames.length]!;
    ctx.save();
    ctx.imageSmoothingEnabled = !activeSheet.pixelated;
    const scale = Math.min((canvas.width - 12) / frame.w, (canvas.height - 12) / frame.h);
    const dw = Math.round(frame.w * scale);
    const dh = Math.round(frame.h * scale);
    const dx = Math.round((canvas.width - dw) / 2);
    const dy = Math.round((canvas.height - dh) / 2);
    ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, dx, dy, dw, dh);
    ctx.restore();
  }, [activeSheet, previewTick]);

  // Sync pixel frames -> WebP atlas (+ optional background R2/D1 upload)
  const commitAtlasResult = async (
    atlasDataUrl: string,
    sheet: SpriteSheetConfig,
    persistCloud: boolean
  ) => {
    setErrorMsg(null);
    // Apply immediately for zero-latency preview
    setRoleSheet({ ...sheet, atlasUrl: atlasDataUrl });

    if (!persistCloud) return;
    setUploading(true);
    try {
      const uploaded = await uploadStudioSpriteAtlas({
        dataUrl: atlasDataUrl,
        width: sheet.frameW * sheet.frames.length,
        height: sheet.frameH,
        author: activeSpec.author,
      });
      setRoleSheet({ ...sheet, atlasUrl: uploaded.url });
      setStatusMsg(
        `Applied ${sheet.frames.length}f sprite (${Math.round(uploaded.byteSize / 1024)} KB · ${uploaded.storage.toUpperCase()}). Click "Apply & Preview"!`
      );
    } catch {
      setStatusMsg(
        `Applied ${sheet.frames.length}f local sprite sheet. Click "Apply & Preview" to test on stage!`
      );
    } finally {
      setUploading(false);
    }
  };

  const applyPixelFramesToStage = async (persistCloud = true) => {
    const { atlasDataUrl, spriteSheet } = composePixelFramesToAtlas(frames, {
      pixelScale: 4,
      fps,
    });
    await commitAtlasResult(atlasDataUrl, spriteSheet, persistCloud);
  };

  // Process raw uploaded / AI-generated image via aldegad/sprite-gen TypeScript port
  const processRawSheetImage = async (imageSrc: string, persistCloud: boolean) => {
    setErrorMsg(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode sprite image.'));
      img.src = imageSrc;
    });

    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(16, Math.round(img.naturalWidth * scale));
    const h = Math.max(16, Math.round(img.naturalHeight * scale));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) throw new Error('Canvas unavailable.');
    sctx.drawImage(img, 0, 0, w, h);

    const imgData = sctx.getImageData(0, 0, w, h);
    const cleaned = prepareSpriteMatte(
      { data: imgData.data, width: w, height: h },
      { mode: matteMode, chromaHex, tolerance }
    );
    sctx.putImageData(new ImageData(new Uint8ClampedArray(cleaned.data), w, h), 0, 0);

    const boxes = extractSpriteComponents(cleaned, {
      mode: sliceMode,
      gridCols,
    });

    if (boxes.length === 0) {
      throw new Error('No visible sprite frames found. Try "Keep Alpha" or lower tolerance.');
    }

    if (boxes.length === 1 && autoAnimateSingle) {
      const synthesized = composeSingleSpriteAnimatedWalkAtlas(srcCanvas, boxes[0]!, {
        pixelated,
        fps,
      });
      setDetectedCount(synthesized.spriteSheet.frames.length);
      await commitAtlasResult(synthesized.atlasDataUrl, synthesized.spriteSheet, persistCloud);
      return;
    }

    setDetectedCount(boxes.length);
    const { atlasDataUrl, spriteSheet } = composeAlignedAtlasCanvas(srcCanvas, boxes, {
      pixelated,
      fps,
    });
    await commitAtlasResult(atlasDataUrl, spriteSheet, persistCloud);
  };

  // Re-run slice automatically when processor sliders change in Upload/AI modes
  const handleReprocessCurrentRaw = () => {
    if (!rawImageUrl) return;
    void processRawSheetImage(rawImageUrl, true).catch((err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process sprite.');
    });
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setRawImageUrl(dataUrl);
      void processRawSheetImage(dataUrl, true).catch((err) => {
        setErrorMsg(err instanceof Error ? err.message : 'Could not slice uploaded sheet.');
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAiRefUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) setAiRefDataUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleAiGenerateSprite = async () => {
    if (aiPrompt.trim().length < 3) {
      setErrorMsg('Enter a short description of your sprite character.');
      return;
    }
    setAiBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await generateAiSpriteStrip({
        prompt: aiPrompt,
        style: aiStyle,
        frameCount: aiFrames,
        ...(aiRefDataUrl ? { referenceImageDataUrl: aiRefDataUrl } : {}),
      });
      setRawImageUrl(res.dataUrl);
      setMatteMode('chroma');
      setChromaHex('#FF00FF');
      setSliceMode('connected');
      await processRawSheetImage(res.dataUrl, true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'AI image generation requires OPENAI_API_KEY or GEMINI_API_KEY configured on the server.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const paintCell = (gx: number, gy: number) => {
    if (gx < 0 || gy < 0 || gx >= GRID_SIZE || gy >= GRID_SIZE) return;
    setFrames((prev) => {
      const next = prev.map(cloneGrid);
      const grid = next[activeFrameIdx];
      if (!grid) return prev;

      if (tool === 'fill') {
        const target = grid[gy]?.[gx] ?? null;
        if (target === color) return prev;
        const queue: Array<[number, number]> = [[gx, gy]];
        const seen = new Set<string>();
        while (queue.length > 0) {
          const [cx, cy] = queue.pop()!;
          const k = `${cx},${cy}`;
          if (seen.has(k)) continue;
          seen.add(k);
          if (cx < 0 || cy < 0 || cx >= GRID_SIZE || cy >= GRID_SIZE) continue;
          if ((grid[cy]?.[cx] ?? null) !== target) continue;
          grid[cy]![cx] = color;
          queue.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
        }
        return next;
      }

      const paintVal = tool === 'eraser' ? null : color;
      grid[gy]![gx] = paintVal;
      if (mirrorX) {
        const mx = GRID_SIZE - 1 - gx;
        grid[gy]![mx] = paintVal;
      }
      return next;
    });
  };

  const activeGrid = frames[activeFrameIdx] ?? frames[0]!;
  const prevGrid = activeFrameIdx > 0 ? frames[activeFrameIdx - 1] : null;

  return (
    <div className="space-y-3" onPointerUp={() => setIsDrawing(false)}>
      {/* Header Role + Actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#111827] border border-slate-800">
          {(['hero', 'enemy'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                role === r ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {activeSheet && (
            <button
              type="button"
              onClick={() => {
                setRoleSheet(undefined);
                setStatusMsg(`Cleared ${role} sprite sheet (reverted to Vector/Built-in).`);
              }}
              className="px-2 py-1 rounded-md border border-slate-800 hover:border-rose-400/50 bg-[#111827] text-[11px] text-slate-300 hover:text-rose-200 cursor-pointer"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => onExtractModularAsset(role, 'save')}
            className="px-2 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-200 cursor-pointer"
          >
            Save Actor
          </button>
          <button
            type="button"
            onClick={() => onExtractModularAsset(role, 'export')}
            title="Export Sprite Actor as .arcade-asset.json"
            className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Live Animated Sprite Preview Strip */}
      <div className="rounded-lg bg-[#090D16] border border-slate-800 p-2.5 flex items-center gap-3">
        <canvas
          ref={previewCanvasRef}
          width={64}
          height={64}
          className="w-16 h-16 rounded-md border border-slate-700 shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-white">
              {activeSheet ? `${activeSheet.frames.length}f Sprite Active` : 'No Sprite Sheet Applied'}
            </span>
            <button
              type="button"
              onClick={() => setPlayingPreview((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#111827] border border-slate-700 text-slate-200 cursor-pointer"
            >
              {playingPreview ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{fps} FPS</span>
            </button>
          </div>
          <input
            type="range"
            min={2}
            max={18}
            value={fps}
            onChange={(e) => {
              const nextFps = Number(e.target.value);
              setFps(nextFps);
              if (activeSheet) {
                setRoleSheet({ ...activeSheet, fps: nextFps });
              }
            }}
            className="w-full accent-cyan-400"
          />
        </div>
      </div>

      {/* 3 Input Modes Selector */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
        {(
          [
            ['pixel', 'Pixel Draw', Grid],
            ['upload', 'Upload Sheet', Upload],
            ['ai', 'AI Sprite', Sparkles],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMode(id);
              setErrorMsg(null);
            }}
            className={`py-1.5 px-2 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              mode === id ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* MODE 1: FREE PIXEL & FRAME EDITOR */}
      {mode === 'pixel' && (
        <div className="space-y-2.5">
          {/* Starter Pixel Presets */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Starter Presets:</span>
            <div className="flex items-center gap-1">
              {(['knight', 'slime', 'starfighter'] as const).map((presetId) => (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => {
                    setFrames(buildPresetFrames(presetId));
                    setActiveFrameIdx(0);
                  }}
                  className="px-2 py-0.5 rounded border border-slate-800 bg-[#111827] hover:border-cyan-500/40 text-[11px] capitalize text-slate-200 cursor-pointer"
                >
                  {presetId}
                </button>
              ))}
            </div>
          </div>

          {/* Drawing Tools & Palette */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {(
                [
                  ['brush', Pencil, 'Draw'],
                  ['eraser', Eraser, 'Erase'],
                  ['fill', PaintBucket, 'Fill'],
                ] as const
              ).map(([tId, Icon, label]) => (
                <button
                  key={tId}
                  type="button"
                  title={label}
                  onClick={() => setTool(tId)}
                  className={`p-1.5 rounded-md border text-xs cursor-pointer ${
                    tool === tId
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
              <button
                type="button"
                title="Mirror X symmetry"
                onClick={() => setMirrorX((v) => !v)}
                className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                  mirrorX
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-[#111827] border-slate-800 text-slate-400'
                }`}
              >
                <FlipHorizontal2 className="w-3 h-3" />
                <span>Mirror</span>
              </button>
              <button
                type="button"
                title="Show previous frame ghost"
                onClick={() => setOnionSkin((v) => !v)}
                className={`px-2 py-1 rounded-md border text-[11px] cursor-pointer ${
                  onionSkin
                    ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                    : 'bg-[#111827] border-slate-800 text-slate-400'
                }`}
              >
                Onion
              </button>
            </div>

            <input
              type="color"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                if (tool === 'eraser') setTool('brush');
              }}
              aria-label="Custom pixel color"
              className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Color ${hex}`}
                onClick={() => {
                  setColor(hex);
                  if (tool === 'eraser') setTool('brush');
                }}
                className={`w-5 h-5 rounded border cursor-pointer ${
                  color === hex ? 'border-white scale-110' : 'border-slate-700'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <span className="text-[10px] font-semibold text-cyan-300 shrink-0">Cosmic 3D:</span>
            <div className="flex flex-wrap gap-1">
              {COSMIC_BRAND_PALETTE.map((hex) => (
                <button
                  key={`cb-${hex}`}
                  type="button"
                  aria-label={`Cosmic color ${hex}`}
                  onClick={() => {
                    setColor(hex);
                    if (tool === 'eraser') setTool('brush');
                  }}
                  className={`w-4 h-4 rounded-sm border cursor-pointer ${
                    color === hex ? 'border-white scale-110' : 'border-slate-700/80'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* 16x16 Interactive Pixel Canvas */}
          <div
            className="mx-auto grid border border-slate-700 rounded-md overflow-hidden select-none touch-none"
            style={{
              gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
              width: '100%',
              maxWidth: '240px',
              aspectRatio: '1 / 1',
              background: '#090D16',
            }}
            onPointerLeave={() => setIsDrawing(false)}
          >
            {activeGrid.map((row, y) =>
              row.map((cellColor, x) => {
                const ghostColor = onionSkin && !cellColor ? prevGrid?.[y]?.[x] : null;
                return (
                  <div
                    key={`${x}-${y}`}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setIsDrawing(true);
                      paintCell(x, y);
                    }}
                    onPointerEnter={() => {
                      if (isDrawing) paintCell(x, y);
                    }}
                    className="border-[0.5px] border-white/[0.04] cursor-crosshair"
                    style={{
                      backgroundColor: cellColor ?? (ghostColor ? `${ghostColor}38` : 'transparent'),
                    }}
                  />
                );
              })
            )}
          </div>

          {/* Frame Timeline */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              {frames.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveFrameIdx(idx)}
                  className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer ${
                    activeFrameIdx === idx
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'bg-[#111827] border border-slate-800 text-slate-300'
                  }`}
                >
                  F{idx + 1}
                </button>
              ))}
              {frames.length < 6 && (
                <>
                  <button
                    type="button"
                    title="Add blank frame"
                    onClick={() => {
                      setFrames((prev) => [...prev, createEmptyGrid()]);
                      setActiveFrameIdx(frames.length);
                    }}
                    className="p-1 rounded bg-[#111827] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate current frame"
                    onClick={() => {
                      setFrames((prev) => [...prev, cloneGrid(activeGrid)]);
                      setActiveFrameIdx(frames.length);
                    }}
                    className="p-1 rounded bg-[#111827] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {frames.length > 1 && (
                <button
                  type="button"
                  title="Delete frame"
                  onClick={() => {
                    setFrames((prev) => prev.filter((_, i) => i !== activeFrameIdx));
                    setActiveFrameIdx(Math.max(0, activeFrameIdx - 1));
                  }}
                  className="p-1 rounded bg-[#111827] border border-slate-800 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={uploading}
              onClick={() => void applyPixelFramesToStage(true)}
              className="px-3 py-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-50"
            >
              {uploading ? 'Saving...' : 'Use Pixel Sprite'}
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: UPLOAD RAW SHEET & AUTO-SLICE (aldegad/sprite-gen pipeline) */}
      {mode === 'upload' && (
        <div className="space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2.5 px-3 rounded-lg border border-dashed border-cyan-500/50 bg-cyan-500/5 hover:bg-cyan-500/10 text-xs font-semibold text-cyan-200 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{rawImageUrl ? 'Replace Raw Sprite Sheet (.png/.webp/.jpg)' : 'Upload Sprite Strip / Character Sheet'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="space-y-1 text-slate-300">
              <span>Background Matte</span>
              <select
                value={matteMode}
                onChange={(e) => setMatteMode(e.target.value as SpriteMatteMode)}
                className="w-full px-2 py-1.5 rounded bg-[#111827] border border-slate-700 text-white"
              >
                <option value="auto-corner">Auto Corner Flood-Fill</option>
                <option value="chroma">Chroma Key Color</option>
                <option value="keep-alpha">Keep Existing Alpha</option>
              </select>
            </label>

            <label className="space-y-1 text-slate-300">
              <span>Frame Slicer</span>
              <select
                value={sliceMode}
                onChange={(e) => setSliceMode(e.target.value as SpriteSliceMode)}
                className="w-full px-2 py-1.5 rounded bg-[#111827] border border-slate-700 text-white"
              >
                <option value="connected">4-Connected Auto (No Clipping)</option>
                <option value="grid">Fixed Equal Columns</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <label className="flex-1 space-y-0.5">
              <span>Matte Tolerance ({tolerance})</span>
              <input
                type="range"
                min={6}
                max={100}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
            {sliceMode === 'grid' && (
              <label className="w-20 space-y-0.5">
                <span>Cols</span>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={gridCols}
                  onChange={(e) => setGridCols(Math.max(1, Math.min(16, Number(e.target.value) || 4)))}
                  className="w-full px-2 py-1 rounded bg-[#111827] border border-slate-700 text-white"
                />
              </label>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pixelated}
                  onChange={(e) => setPixelated(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span>Crisp Pixel Filtering</span>
              </label>

              <button
                type="button"
                disabled={!rawImageUrl || uploading}
                onClick={handleReprocessCurrentRaw}
                className="px-3 py-1.5 rounded-md bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                {uploading ? 'Processing...' : `Slice & Align${detectedCount > 0 ? ` (${detectedCount}f)` : ''}`}
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoAnimateSingle}
                onChange={(e) => setAutoAnimateSingle(e.target.checked)}
                className="accent-cyan-400"
              />
              <span>Auto-Animate 1-Frame Image (4f Walk Cycle)</span>
            </label>
          </div>
        </div>
      )}

      {/* MODE 3: AI SPRITE GENERATOR -> PIPELINE SLICER */}
      {mode === 'ai' && (
        <div className="space-y-2.5">
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={2}
            placeholder="Describe your character (e.g. armored frog knight with glowing lance)"
            className="w-full px-2.5 py-2 rounded-lg bg-[#090D16] border border-slate-700 text-xs text-white focus:border-cyan-400 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <input
              ref={aiRefInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={handleAiRefUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => aiRefInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded-md border border-slate-700 bg-[#111827] hover:border-cyan-400/50 text-[11px] text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-300" />
              <span>{aiRefDataUrl ? 'Reference Attached ✓' : 'Attach Reference Image (img2img)'}</span>
            </button>
            {aiRefDataUrl && (
              <button
                type="button"
                onClick={() => setAiRefDataUrl(null)}
                className="text-[11px] text-rose-300 hover:underline cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="space-y-1 text-slate-300">
              <span>Art Style</span>
              <select
                value={aiStyle}
                onChange={(e) => setAiStyle(e.target.value as 'pixel' | 'vector' | 'chibi' | 'cosmic3d')}
                className="w-full px-2 py-1.5 rounded bg-[#111827] border border-slate-700 text-white"
              >
                <option value="cosmic3d">Cosmic 3D Jewel (Brand)</option>
                <option value="pixel">16-Bit Pixel Art</option>
                <option value="vector">Clean Arcade Vector</option>
                <option value="chibi">Chibi Game Character</option>
              </select>
            </label>
            <label className="space-y-1 text-slate-300">
              <span>Poses / Frames</span>
              <select
                value={aiFrames}
                onChange={(e) => setAiFrames(Number(e.target.value))}
                className="w-full px-2 py-1.5 rounded bg-[#111827] border border-slate-700 text-white"
              >
                <option value={4}>4 Frames (Walk Loop)</option>
                <option value={6}>6 Frames (Full Cycle)</option>
              </select>
            </label>
          </div>

          <button
            type="button"
            disabled={aiBusy || uploading}
            onClick={() => void handleAiGenerateSprite()}
            className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-105 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{aiBusy ? 'Generating & Auto-Slicing...' : 'Generate & Slice Sprite Sheet'}</span>
          </button>
          <p className="text-[11px] text-slate-400 leading-snug">
            Auto-runs chroma keying, 4-connected frame extraction, and foot alignment before applying. Free Pixel Draw & Upload Sheet modes need zero AI keys.
          </p>
        </div>
      )}

      {statusMsg && (
        <div className="px-2.5 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-400/40 text-[11px] text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-2.5 py-1.5 rounded-md bg-rose-500/15 border border-rose-400/40 text-[11px] text-rose-200">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
