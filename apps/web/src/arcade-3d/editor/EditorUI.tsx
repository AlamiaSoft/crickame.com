import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Grid3X3,
  Hexagon,
  MousePointer2,
  Play,
  Redo2,
  Save,
  Shapes,
  Share2,
  Sparkles,
  SquareMinus,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { PoolPhysicsEngine } from '../game/pool/PhysicsEngine';
import { EditorOverlayData, Renderer2D } from '../game/pool/Renderer2D';
import {
  LETTER_BLUEPRINTS,
  LETTER_CATEGORIES,
  createEditorPresetFromLetter,
} from '../game/pool/letterTables';
import { CAMPAIGN_STAGES, encodeStageForUrl } from '../game/pool/stages';
import { BALL_STYLES, StageDefinition, TABLE_THEME_PRESETS } from '../game/pool/types';
import {
  EditorController,
  EditorMechanicKind,
  EditorTool,
  MirrorMode,
} from './EditorController';

interface EditorUIProps {
  initialStage?: StageDefinition;
  savedCustomStages: StageDefinition[];
  onPlaytest: (stage: StageDefinition) => void;
  onSaveCustomStage: (stage: StageDefinition) => void;
  onExitEditor: () => void;
}

const MECHANIC_OPTIONS: Array<{ id: EditorMechanicKind; label: string }> = [
  { id: 'bumper', label: 'Pinball Bumper' },
  { id: 'portal', label: 'Portal Pair (A↔B)' },
  { id: 'boost', label: 'Boost Pad' },
  { id: 'gate', label: 'One-Way Gate' },
  { id: 'breakable', label: 'Breakable Ice' },
  { id: 'mover', label: 'Moving Wall' },
];

export function EditorUI({
  initialStage,
  savedCustomStages,
  onPlaytest,
  onSaveCustomStage,
  onExitEditor,
}: EditorUIProps) {
  const controllerRef = useRef<EditorController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new EditorController(initialStage);
  }
  const ctrl = controllerRef.current;

  const [, setVersion] = useState(0);
  const [jsonModalMode, setJsonModalMode] = useState<'import' | 'export' | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [copiedFlag, setCopiedFlag] = useState(false);
  const [loadDropdownOpen, setLoadDropdownOpen] = useState(false);
  const [letterDropdownOpen, setLetterDropdownOpen] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [sharedToast, setSharedToast] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Renderer2D | null>(null);
  const previewEngineRef = useRef<PoolPhysicsEngine | null>(null);

  useEffect(() => {
    ctrl.setOnChange(() => setVersion((v) => v + 1));
  }, [ctrl]);

  // Keyboard shortcuts: Enter closes polygon, Esc cancels draft, Delete/Backspace removes selected, Ctrl+Z/Y undo/redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Enter' && (ctrl.tool === 'poly_outer' || ctrl.tool === 'poly_hole')) {
        e.preventDefault();
        ctrl.finishPolygonDraft();
      } else if (e.key === 'Escape') {
        ctrl.cancelDraft();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (ctrl.selection) {
          e.preventDefault();
          ctrl.deleteSelected();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) ctrl.redo();
        else ctrl.undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        ctrl.redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ctrl]);

  // Mount Renderer2D and keep live visual loop running for portals/boosts/movers preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new Renderer2D(canvas);
    rendererRef.current = renderer;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      renderer.resize(parent.clientWidth, parent.clientHeight);
    };
    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let lastTs = performance.now();
    let lastStageRef: StageDefinition | null = null;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!previewEngineRef.current || lastStageRef !== ctrl.stage) {
        previewEngineRef.current = new PoolPhysicsEngine(ctrl.validation.normalizedStage);
        lastStageRef = ctrl.stage;
      }
      previewEngineRef.current.step(dt);
      const snap = previewEngineRef.current.getRenderSnapshot();

      const overlay: EditorOverlayData = {
        gridSnap: ctrl.gridSnap,
        mirrorMode: ctrl.mirrorMode,
        activeDraftVertices: ctrl.draftVertices,
        activeDraftWinding: ctrl.tool === 'poly_hole' ? 'CW' : 'CCW',
        hoverLogical: ctrl.hoverLogical,
        selected: ctrl.selection,
        warningPoints: ctrl.validation.issues
          .filter((iss) => iss.point)
          .map((iss) => ({ x: iss.point!.x, y: iss.point!.y, message: iss.message })),
      };
      renderer.render(snap, overlay);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      rendererRef.current = null;
    };
  }, [ctrl]);

  const stage = ctrl.stage;
  const validation = ctrl.validation;

  const allLoadableStages = useMemo(
    () => [
      ...savedCustomStages.map((s) => ({ label: `My Stage: ${s.title}`, stage: s })),
      ...CAMPAIGN_STAGES.map((s) => ({ label: `Stage ${s.stageId}: ${s.title}`, stage: s })),
    ],
    [savedCustomStages]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = renderer.screenToLogical(e.clientX, e.clientY);
    ctrl.handlePointerDown(pt.x, pt.y);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const pt = renderer.screenToLogical(e.clientX, e.clientY);
    ctrl.handlePointerMove(pt.x, pt.y);
  };

  const handleCanvasPointerUp = () => {
    ctrl.handlePointerUp();
  };

  const openExportModal = () => {
    setJsonText(ctrl.exportNormalizedJSON());
    setJsonError('');
    setCopiedFlag(false);
    setJsonModalMode('export');
  };

  const openImportModal = () => {
    setJsonText('');
    setJsonError('');
    setJsonModalMode('import');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      setCopiedFlag(true);
      window.setTimeout(() => setCopiedFlag(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${stage.title.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'custom_stage'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyImport = () => {
    const res = ctrl.importJSON(jsonText);
    if (!res.ok) {
      setJsonError(res.error || 'Invalid JSON.');
    } else {
      setJsonModalMode(null);
    }
  };

  const handleSave = () => {
    const normalized = ctrl.validation.normalizedStage;
    onSaveCustomStage(normalized);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const handleShareLink = () => {
    if (!validation.valid) return;
    const encoded = encodeStageForUrl(validation.normalizedStage);
    const url = `${window.location.origin}/arcade/eight-ball-legend?stage=${encodeURIComponent(encoded)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setSharedToast(true);
    window.setTimeout(() => setSharedToast(false), 2200);
  };

  const handleTest = () => {
    if (!validation.valid) return;
    onPlaytest(validation.normalizedStage);
  };

  const renderInspector = () => {
    const sel = ctrl.selection;
    if (!sel) {
      return (
        <div className="space-y-3 text-xs text-slate-400">
          <p className="leading-relaxed">
            Click any vertex, ball, pocket, or mechanic on the canvas to inspect and adjust its numeric properties.
          </p>
          <div className="border-t border-white/10 pt-3 space-y-1.5 text-[11px]">
            <p className="text-slate-300 font-semibold">Quick Tips</p>
            <p>· Drag white edge midpoints to split walls into new angles.</p>
            <p>· Press Enter or click the gold start vertex to close a polygon.</p>
            <p>· Press Delete / Backspace to remove selected items.</p>
          </div>
        </div>
      );
    }

    if (sel.kind === 'vertex') {
      const poly = stage.playablePolygons[sel.polyIndex!];
      const v = poly?.vertices[sel.vertexIndex!];
      if (!poly || !v) return null;
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {poly.winding === 'CCW' ? 'Outer Wall Vertex' : 'Island Hole Vertex'}
            </span>
            <button
              type="button"
              onClick={() => ctrl.deleteSelected()}
              className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumField
              label="X"
              value={v[0]}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.playablePolygons[s.polyIndex!].vertices[s.vertexIndex!][0] = val;
                })
              }
            />
            <NumField
              label="Y"
              value={v[1]}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.playablePolygons[s.polyIndex!].vertices[s.vertexIndex!][1] = val;
                })
              }
            />
          </div>
        </div>
      );
    }

    if (sel.kind === 'ball') {
      const b = stage.balls[sel.index];
      if (!b) return null;
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {b.num === 0 ? 'Cue Ball (0)' : b.num === 8 ? '8-Ball (#8)' : `Object Ball #${b.num}`}
            </span>
            <button
              type="button"
              onClick={() => ctrl.deleteSelected()}
              className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumField
              label="X"
              value={b.x}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.balls[s.index].x = val;
                })
              }
            />
            <NumField
              label="Y"
              value={b.y}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.balls[s.index].y = val;
                })
              }
            />
          </div>
        </div>
      );
    }

    if (sel.kind === 'pocket') {
      const p = stage.pockets[sel.index];
      if (!p) return null;
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {p.type === 'hazard' ? 'Hazard Skull Pocket' : 'Standard Pocket'}
            </span>
            <button
              type="button"
              onClick={() => ctrl.deleteSelected()}
              className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumField
              label="X"
              value={p.x}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.pockets[s.index].x = val;
                })
              }
            />
            <NumField
              label="Y"
              value={p.y}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.pockets[s.index].y = val;
                })
              }
            />
            <NumField
              label="Radius"
              value={p.r}
              min={18}
              max={42}
              onChange={(val) =>
                ctrl.updateSelectedEntity((st, s) => {
                  st.pockets[s.index].r = val;
                })
              }
            />
            <div className="flex flex-col gap-1">
              <label className="text-[11px] text-slate-400">Type</label>
              <select
                value={p.type}
                onChange={(e) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    st.pockets[s.index].type = e.target.value as 'standard' | 'hazard';
                  })
                }
                className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
              >
                <option value="standard">Standard</option>
                <option value="hazard">Hazard</option>
              </select>
            </div>
          </div>
        </div>
      );
    }

    if (sel.kind === 'mechanic') {
      const m = stage.mechanics[sel.index];
      if (!m) return null;
      return (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold capitalize text-white">{m.type} Mechanic</span>
            <button
              type="button"
              onClick={() => ctrl.deleteSelected()}
              className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Delete
            </button>
          </div>

          {m.type === 'bumper' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="X"
                value={m.x}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'bumper') item.x = val;
                  })
                }
              />
              <NumField
                label="Y"
                value={m.y}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'bumper') item.y = val;
                  })
                }
              />
              <NumField
                label="Radius"
                value={m.r}
                min={14}
                max={55}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'bumper') item.r = val;
                  })
                }
              />
              <NumField
                label="Bounce"
                value={m.restitution}
                step={0.05}
                min={1.0}
                max={1.6}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'bumper') item.restitution = val;
                  })
                }
              />
            </div>
          )}

          {m.type === 'portal' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="X"
                value={m.x}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'portal') item.x = val;
                  })
                }
              />
              <NumField
                label="Y"
                value={m.y}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'portal') item.y = val;
                  })
                }
              />
              <NumField
                label="Radius"
                value={m.r}
                min={16}
                max={40}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'portal') item.r = val;
                  })
                }
              />
              <div className="flex flex-col gap-1">
                <label className="text-[11px] text-slate-400">Linked Target</label>
                <div className="rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1.5 font-mono-num text-xs text-cyan-300">
                  {m.id} ↔ {m.targetId}
                </div>
              </div>
            </div>
          )}

          {m.type === 'boost' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="X"
                value={m.x}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.x = val;
                  })
                }
              />
              <NumField
                label="Y"
                value={m.y}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.y = val;
                  })
                }
              />
              <NumField
                label="Width"
                value={m.w}
                min={24}
                max={320}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.w = val;
                  })
                }
              />
              <NumField
                label="Height"
                value={m.h}
                min={24}
                max={320}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.h = val;
                  })
                }
              />
              <NumField
                label="Boost VX"
                value={m.vx}
                step={20}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.vx = val;
                  })
                }
              />
              <NumField
                label="Boost VY"
                value={m.vy}
                step={20}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'boost') item.vy = val;
                  })
                }
              />
            </div>
          )}

          {m.type === 'breakable' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="X"
                value={m.x}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'breakable') item.x = val;
                  })
                }
              />
              <NumField
                label="Y"
                value={m.y}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'breakable') item.y = val;
                  })
                }
              />
              <NumField
                label="Width"
                value={m.w}
                min={14}
                max={260}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'breakable') item.w = val;
                  })
                }
              />
              <NumField
                label="Height"
                value={m.h}
                min={14}
                max={260}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'breakable') item.h = val;
                  })
                }
              />
              <NumField
                label="Durability HP"
                value={m.hp}
                min={1}
                max={5}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'breakable') item.hp = Math.max(1, Math.round(val));
                  })
                }
              />
            </div>
          )}

          {m.type === 'gate' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="X1"
                value={m.x1}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.x1 = val;
                  })
                }
              />
              <NumField
                label="Y1"
                value={m.y1}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.y1 = val;
                  })
                }
              />
              <NumField
                label="X2"
                value={m.x2}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.x2 = val;
                  })
                }
              />
              <NumField
                label="Y2"
                value={m.y2}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.y2 = val;
                  })
                }
              />
              <NumField
                label="Allow Dir X"
                value={m.allowDirX}
                step={1}
                min={-1}
                max={1}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.allowDirX = val;
                  })
                }
              />
              <NumField
                label="Allow Dir Y"
                value={m.allowDirY}
                step={1}
                min={-1}
                max={1}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'gate') item.allowDirY = val;
                  })
                }
              />
            </div>
          )}

          {m.type === 'mover' && (
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="Travel X"
                value={m.moveX}
                step={10}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'mover') item.moveX = val;
                  })
                }
              />
              <NumField
                label="Travel Y"
                value={m.moveY}
                step={10}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'mover') item.moveY = val;
                  })
                }
              />
              <NumField
                label="Speed"
                value={m.speed}
                step={0.2}
                min={0.2}
                max={5}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'mover') item.speed = val;
                  })
                }
              />
              <NumField
                label="Phase"
                value={m.phase}
                step={0.3}
                onChange={(val) =>
                  ctrl.updateSelectedEntity((st, s) => {
                    const item = st.mechanics[s.index];
                    if (item.type === 'mover') item.phase = val;
                  })
                }
              />
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#070910] text-slate-100">
      {/* Zone 1: Top Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b0e17] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExitEditor}
            className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Back
          </button>

          <input
            type="text"
            value={stage.title}
            onChange={(e) => ctrl.updateStageMeta({ title: e.target.value })}
            aria-label="Stage Title"
            placeholder="Stage Title"
            className="w-36 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white focus:border-cyan-400 focus:outline-none sm:w-44"
          />

          <select
            value={stage.mode}
            onChange={(e) =>
              ctrl.updateStageMeta({ mode: e.target.value as 'puzzle_8ball' | 'classic_8ball' })
            }
            aria-label="Game Mode"
            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200"
          >
            <option value="puzzle_8ball">Puzzle 8-Ball</option>
            <option value="classic_8ball">Classic 8-Ball</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs text-slate-400 whitespace-nowrap">
            <span>Par</span>
            <input
              type="number"
              min={1}
              max={20}
              value={stage.parShots}
              onChange={(e) => ctrl.updateStageMeta({ parShots: Number(e.target.value) || 4 })}
              className="w-12 rounded-lg border border-white/15 bg-slate-900 px-1.5 py-1 text-center font-mono-num text-xs font-bold text-white"
            />
          </label>

          {/* Theme Swatches */}
          <div className="hidden items-center gap-1 xl:flex" title="Table Theme Preset">
            {TABLE_THEME_PRESETS.slice(0, 6).map((preset) => {
              const active = preset.theme.felt === stage.theme.felt;
              return (
                <button
                  key={preset.name}
                  type="button"
                  title={preset.name}
                  onClick={() => ctrl.updateStageMeta({ theme: { ...preset.theme } })}
                  className={`h-6 w-6 rounded-md border transition cursor-pointer ${
                    active ? 'border-amber-400 scale-110' : 'border-white/20 hover:border-white/50'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${preset.theme.felt} 55%, ${preset.theme.rail} 55%)`,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Grid, Mirror & File Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              ctrl.gridSnap = ctrl.gridSnap === 10 ? 20 : ctrl.gridSnap === 20 ? 0 : 10;
              setVersion((v) => v + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Grid3X3 className="h-3.5 w-3.5 text-cyan-400" />
            <span>Snap: {ctrl.gridSnap > 0 ? `${ctrl.gridSnap}px` : 'Off'}</span>
          </button>

          <select
            value={ctrl.mirrorMode}
            onChange={(e) => {
              ctrl.mirrorMode = e.target.value as MirrorMode;
              setVersion((v) => v + 1);
            }}
            aria-label="Mirror Symmetry"
            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200"
          >
            <option value="none">Mirror: None</option>
            <option value="horizontal">Mirror: Horiz</option>
            <option value="vertical">Mirror: Vert</option>
          </select>

          <button
            type="button"
            onClick={() => ctrl.undo()}
            disabled={!ctrl.canUndo()}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => ctrl.redo()}
            disabled={!ctrl.canRedo()}
            title="Redo (Ctrl+Y)"
            className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => ctrl.newBlank()}
            title="New Blank Table"
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setLetterDropdownOpen((o) => !o);
                setLoadDropdownOpen(false);
              }}
              title="Seed from 24 Letter Table Shapes"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shapes className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Letters</span>
            </button>
            {letterDropdownOpen && (
              <div className="absolute right-0 top-9 z-40 max-h-80 w-72 overflow-y-auto rounded-xl border border-white/15 bg-[#0e1320] p-2.5 shadow-2xl space-y-2.5">
                {LETTER_CATEGORIES.map((cat) => {
                  const items = LETTER_BLUEPRINTS.filter((b) => b.category === cat.id);
                  return (
                    <div key={cat.id}>
                      <div className="mb-1 text-[10px] font-bold text-slate-400">
                        {cat.label}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {items.map((bp) => (
                          <button
                            key={bp.letter}
                            type="button"
                            title={bp.title}
                            onClick={() => {
                              ctrl.loadStage(createEditorPresetFromLetter(bp.letter));
                              setLetterDropdownOpen(false);
                            }}
                            className="flex h-8 items-center justify-center rounded-md border border-white/10 bg-slate-900 font-display text-xs font-black text-white hover:border-amber-400/70 hover:bg-amber-400 hover:text-slate-950 cursor-pointer"
                          >
                            {bp.letter}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setLoadDropdownOpen((o) => !o);
                setLetterDropdownOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Load</span>
            </button>
            {loadDropdownOpen && (
              <div className="absolute right-0 top-9 z-40 max-h-72 w-60 overflow-y-auto rounded-xl border border-white/15 bg-[#0e1320] p-1.5 shadow-2xl">
                {allLoadableStages.map((entry, idx) => (
                  <button
                    key={`${entry.stage.stageId}-${idx}`}
                    type="button"
                    onClick={() => {
                      ctrl.loadStage(entry.stage);
                      setLoadDropdownOpen(false);
                    }}
                    className="block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={openExportModal}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            disabled={!validation.valid}
            title="Copy Playable Stage Link"
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {sharedToast ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{sharedToast ? 'Link Copied!' : 'Share'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savedToast ? 'Saved!' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={handleTest}
            disabled={!validation.valid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Test Stage</span>
          </button>
        </div>
      </div>

      {/* Main 3-Zone Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Zone 2: Left Tool Palette */}
        <aside className="flex w-52 shrink-0 flex-col gap-3 overflow-y-auto border-r border-white/10 bg-[#0b0e17] p-3">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-slate-400">Tools</div>
            <ToolBtn
              active={ctrl.tool === 'select'}
              icon={<MousePointer2 className="h-3.5 w-3.5" />}
              label="Select / Move"
              onClick={() => ctrl.setTool('select')}
            />
            <ToolBtn
              active={ctrl.tool === 'poly_outer'}
              icon={<Hexagon className="h-3.5 w-3.5" />}
              label="Outer Table (CCW)"
              onClick={() => ctrl.setTool('poly_outer')}
            />
            <ToolBtn
              active={ctrl.tool === 'poly_hole'}
              icon={<SquareMinus className="h-3.5 w-3.5" />}
              label="Island Hole (CW)"
              onClick={() => ctrl.setTool('poly_hole')}
            />
            <ToolBtn
              active={ctrl.tool === 'pocket'}
              icon={<Circle className="h-3.5 w-3.5" />}
              label="Place Pocket"
              onClick={() => ctrl.setTool('pocket')}
            />
            <ToolBtn
              active={ctrl.tool === 'ball'}
              icon={<span className="inline-block h-3.5 w-3.5 rounded-full bg-white text-[9px] font-black leading-3.5 text-center text-slate-950">8</span>}
              label="Place Ball"
              onClick={() => ctrl.setTool('ball')}
            />
            <ToolBtn
              active={ctrl.tool === 'mechanic'}
              icon={<Sparkles className="h-3.5 w-3.5" />}
              label="Place Mechanic"
              onClick={() => ctrl.setTool('mechanic')}
            />
          </div>

          {/* Sub-options based on active tool */}
          {(ctrl.tool === 'poly_outer' || ctrl.tool === 'poly_hole') && (
            <div className="border-t border-white/10 pt-3 space-y-2 text-xs">
              <p className="text-slate-300">
                Click canvas to place vertices ({ctrl.draftVertices.length} placed).
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={ctrl.draftVertices.length < 3}
                  onClick={() => ctrl.finishPolygonDraft()}
                  className="flex-1 rounded-lg bg-cyan-400 px-2 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40 cursor-pointer"
                >
                  Close Shape
                </button>
                <button
                  type="button"
                  onClick={() => ctrl.cancelDraft()}
                  className="rounded-lg border border-white/15 px-2 py-1.5 text-xs text-slate-300 hover:bg-white/5 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {ctrl.tool === 'pocket' && (
            <div className="border-t border-white/10 pt-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">Pocket Type</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    ctrl.pocketType = 'standard';
                    setVersion((v) => v + 1);
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                    ctrl.pocketType === 'standard'
                      ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ctrl.pocketType = 'hazard';
                    setVersion((v) => v + 1);
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold cursor-pointer ${
                    ctrl.pocketType === 'hazard'
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-white/10 bg-slate-900 text-slate-400'
                  }`}
                >
                  Hazard
                </button>
              </div>
            </div>
          )}

          {ctrl.tool === 'ball' && (
            <div className="border-t border-white/10 pt-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-400">Ball Number (0–15)</div>
              <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: 16 }, (_, num) => {
                  const st = BALL_STYLES[num];
                  const active = ctrl.ballNum === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        ctrl.ballNum = num;
                        setVersion((v) => v + 1);
                      }}
                      className={`flex h-8 w-full items-center justify-center rounded-lg border text-xs font-black transition cursor-pointer ${
                        active ? 'border-amber-400 ring-1 ring-amber-400' : 'border-white/15'
                      }`}
                      style={{
                        backgroundColor: num === 0 ? '#f8fafc' : st.color,
                        color: num === 0 || num === 1 || num === 9 ? '#0f172a' : '#ffffff',
                      }}
                    >
                      {num === 0 ? 'C' : num}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {ctrl.tool === 'mechanic' && (
            <div className="border-t border-white/10 pt-3 space-y-1">
              <div className="text-[11px] font-semibold text-slate-400">Mechanic Type</div>
              {MECHANIC_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    ctrl.mechanicKind = opt.id;
                    setVersion((v) => v + 1);
                  }}
                  className={`block w-full rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold cursor-pointer ${
                    ctrl.mechanicKind === opt.id
                      ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                      : 'border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Central 1100 x 680 Interactive Canvas */}
        <div className="relative min-w-0 flex-1 bg-[#060810]">
          <canvas
            ref={canvasRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className="block h-full w-full cursor-crosshair touch-none"
          />
          {ctrl.hoverLogical && (
            <div className="pointer-events-none absolute bottom-2.5 left-3 rounded-lg bg-[#0b0e17]/90 px-2.5 py-1 font-mono-num text-[11px] text-slate-300 border border-white/10">
              X {ctrl.hoverLogical.x} · Y {ctrl.hoverLogical.y}
            </div>
          )}
        </div>

        {/* Zone 3: Right Contextual Inspector & Validation */}
        <aside className="flex w-64 shrink-0 flex-col gap-4 overflow-y-auto border-l border-white/10 bg-[#0b0e17] p-3.5">
          <div>
            <div className="mb-2 text-[11px] font-semibold text-slate-400">Inspector</div>
            {renderInspector()}
          </div>

          <div className="border-t border-white/10 pt-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-400">Stage Validation</span>
              {validation.valid ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5" /> Needs Fix
                </span>
              )}
            </div>
            {validation.issues.length === 0 ? (
              <p className="text-xs text-slate-400">
                Winding normalized, corridors clear, and 8-Ball rules complete.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {validation.issues.map((iss, idx) => (
                  <li
                    key={idx}
                    className={`rounded-lg border px-2.5 py-1.5 leading-snug ${
                      iss.severity === 'error'
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                        : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    {iss.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* JSON Import / Export Modal */}
      {jsonModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="flex w-full max-w-2xl flex-col gap-3 rounded-2xl border border-white/15 bg-[#0e1320] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {jsonModalMode === 'export' ? 'Export Stage JSON' : 'Import Stage JSON'}
              </h3>
              <button
                type="button"
                onClick={() => setJsonModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              readOnly={jsonModalMode === 'export'}
              rows={15}
              placeholder="Paste stage JSON matching the 8-Ball Legend schema..."
              className="w-full rounded-xl border border-white/15 bg-[#070910] p-3 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none select-text"
            />

            {jsonError && <p className="text-xs font-semibold text-rose-400">{jsonError}</p>}

            <div className="flex items-center justify-end gap-2">
              {jsonModalMode === 'export' ? (
                <>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {copiedFlag ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedFlag ? 'Copied!' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download .json</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                >
                  Load Stage JSON
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToolBtn({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
        active
          ? 'border-cyan-400/60 bg-cyan-400/15 text-white'
          : 'border-transparent bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white'
      }`}
    >
      <span className={active ? 'text-cyan-300' : 'text-slate-400'}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function NumField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-slate-400">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 font-mono-num text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
      />
    </label>
  );
}
