import {
  BALL_R,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MechanicDef,
  PocketType,
  StageDefinition,
} from '../game/pool/types';
import {
  findEdgeMidpointHit,
  isClosingClick,
  normalizePolygonWinding,
  snapPointToNearestCushion,
} from './PolygonTool';
import { validateStage, ValidationResult } from './StageValidator';

export type EditorTool =
  | 'select'
  | 'poly_outer'
  | 'poly_hole'
  | 'pocket'
  | 'ball'
  | 'mechanic';

export type EditorMechanicKind =
  | 'bumper'
  | 'portal'
  | 'boost'
  | 'gate'
  | 'breakable'
  | 'mover';

export type MirrorMode = 'none' | 'horizontal' | 'vertical';

export interface EditorSelection {
  kind: 'vertex' | 'ball' | 'pocket' | 'mechanic';
  polyIndex?: number;
  vertexIndex?: number;
  index: number;
}

export function createBlankStage(): StageDefinition {
  return {
    stageId: Math.floor(1000 + Math.random() * 8999),
    title: 'Custom Table',
    world: 'Custom Workshop',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 110],
          [980, 110],
          [980, 570],
          [120, 570],
        ],
      },
    ],
    pockets: [
      { x: 128, y: 118, r: 26, type: 'standard' },
      { x: 972, y: 118, r: 26, type: 'standard' },
      { x: 972, y: 562, r: 26, type: 'standard' },
      { x: 128, y: 562, r: 26, type: 'standard' },
    ],
    mechanics: [],
    balls: [
      { num: 0, x: 260, y: 340 },
      { num: 1, x: 640, y: 260 },
      { num: 8, x: 820, y: 340 },
    ],
  };
}

function cloneStage(stage: StageDefinition): StageDefinition {
  return JSON.parse(JSON.stringify(stage)) as StageDefinition;
}

const MAX_UNDO = 50;

export class EditorController {
  public stage: StageDefinition;
  public tool: EditorTool = 'select';
  public pocketType: PocketType = 'standard';
  public ballNum = 1;
  public mechanicKind: EditorMechanicKind = 'bumper';
  public gridSnap = 10; // 0 = Off, 10, 20
  public mirrorMode: MirrorMode = 'none';

  public selection: EditorSelection | null = null;
  public draftVertices: [number, number][] = [];
  public hoverLogical: { x: number; y: number } | null = null;
  public validation: ValidationResult;

  private undoStack: StageDefinition[] = [];
  private redoStack: StageDefinition[] = [];
  private isDragging = false;
  private dragStartStage: StageDefinition | null = null;
  private dragLastPos: { x: number; y: number } | null = null;
  private portalCounter = 1;
  private breakableCounter = 1;
  private onChange?: () => void;

  constructor(initialStage?: StageDefinition, onChange?: () => void) {
    this.stage = cloneStage(initialStage ?? createBlankStage());
    this.onChange = onChange;
    this.validation = validateStage(this.stage);
  }

  public setOnChange(cb: () => void): void {
    this.onChange = cb;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  private pushUndo(prev?: StageDefinition): void {
    this.undoStack.push(cloneStage(prev ?? this.stage));
    if (this.undoStack.length > MAX_UNDO) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  private notify(): void {
    this.validation = validateStage(this.stage);
    this.onChange?.();
  }

  public undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(cloneStage(this.stage));
    this.stage = prev;
    this.selection = null;
    this.draftVertices = [];
    this.notify();
  }

  public redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(cloneStage(this.stage));
    this.stage = next;
    this.selection = null;
    this.draftVertices = [];
    this.notify();
  }

  public loadStage(stage: StageDefinition): void {
    this.pushUndo();
    this.stage = cloneStage(stage);
    this.selection = null;
    this.draftVertices = [];
    this.notify();
  }

  public newBlank(): void {
    this.loadStage(createBlankStage());
  }

  public setTool(tool: EditorTool): void {
    if (this.draftVertices.length > 0 && tool !== 'poly_outer' && tool !== 'poly_hole') {
      this.draftVertices = [];
    }
    this.tool = tool;
    this.notify();
  }

  public snapCoord(x: number, y: number): { x: number; y: number } {
    const cx = Math.max(20, Math.min(LOGICAL_WIDTH - 20, x));
    const cy = Math.max(20, Math.min(LOGICAL_HEIGHT - 20, y));
    if (this.gridSnap <= 0) return { x: Math.round(cx), y: Math.round(cy) };
    return {
      x: Math.round(cx / this.gridSnap) * this.gridSnap,
      y: Math.round(cy / this.gridSnap) * this.gridSnap,
    };
  }

  private mirrorPoint(x: number, y: number): { x: number; y: number } | null {
    if (this.mirrorMode === 'horizontal') {
      const mx = LOGICAL_WIDTH - x;
      if (Math.abs(mx - x) < 8) return null;
      return { x: Math.round(mx), y: Math.round(y) };
    }
    if (this.mirrorMode === 'vertical') {
      const my = LOGICAL_HEIGHT - y;
      if (Math.abs(my - y) < 8) return null;
      return { x: Math.round(x), y: Math.round(my) };
    }
    return null;
  }

  public finishPolygonDraft(): boolean {
    if (this.draftVertices.length < 3) {
      this.draftVertices = [];
      this.notify();
      return false;
    }
    const winding = this.tool === 'poly_hole' ? 'CW' : 'CCW';
    this.pushUndo();
    this.stage.playablePolygons.push(normalizePolygonWinding(this.draftVertices, winding));
    this.draftVertices = [];
    this.tool = 'select';
    this.notify();
    return true;
  }

  public cancelDraft(): void {
    if (this.draftVertices.length > 0) {
      this.draftVertices = [];
      this.notify();
    }
  }

  public handlePointerDown(rawX: number, rawY: number): void {
    const snapped = this.snapCoord(rawX, rawY);

    if (this.tool === 'poly_outer' || this.tool === 'poly_hole') {
      if (isClosingClick(this.draftVertices, snapped.x, snapped.y)) {
        this.finishPolygonDraft();
      } else {
        this.draftVertices.push([snapped.x, snapped.y]);
        this.notify();
      }
      return;
    }

    if (this.tool === 'pocket') {
      this.pushUndo();
      const cSnap = snapPointToNearestCushion(this.stage.playablePolygons, snapped.x, snapped.y, 26);
      const px = cSnap.snapped ? cSnap.x : snapped.x;
      const py = cSnap.snapped ? cSnap.y : snapped.y;
      this.stage.pockets.push({ x: px, y: py, r: 26, type: this.pocketType });
      this.selection = { kind: 'pocket', index: this.stage.pockets.length - 1 };

      const mirrored = this.mirrorPoint(px, py);
      if (mirrored) {
        this.stage.pockets.push({ x: mirrored.x, y: mirrored.y, r: 26, type: this.pocketType });
      }
      this.notify();
      return;
    }

    if (this.tool === 'ball') {
      this.pushUndo();
      // Enforce single Cue Ball (0) and single 8-Ball (8)
      if (this.ballNum === 0 || this.ballNum === 8) {
        const existingIdx = this.stage.balls.findIndex((b) => b.num === this.ballNum);
        if (existingIdx >= 0) {
          this.stage.balls[existingIdx].x = snapped.x;
          this.stage.balls[existingIdx].y = snapped.y;
          this.selection = { kind: 'ball', index: existingIdx };
          this.notify();
          return;
        }
      }
      this.stage.balls.push({ num: this.ballNum, x: snapped.x, y: snapped.y });
      this.selection = { kind: 'ball', index: this.stage.balls.length - 1 };
      this.notify();
      return;
    }

    if (this.tool === 'mechanic') {
      this.placeMechanic(snapped.x, snapped.y);
      return;
    }

    // Select / Move tool
    const hit = this.hitTest(rawX, rawY);
    if (hit) {
      this.selection = hit;
      this.isDragging = true;
      this.dragStartStage = cloneStage(this.stage);
      this.dragLastPos = snapped;
      this.notify();
      return;
    }

    // Check edge midpoint split
    const midHit = findEdgeMidpointHit(this.stage.playablePolygons, rawX, rawY, 12);
    if (midHit) {
      this.pushUndo();
      const poly = this.stage.playablePolygons[midHit.polyIndex];
      poly.vertices.splice(midHit.insertIndex, 0, midHit.point);
      this.selection = {
        kind: 'vertex',
        polyIndex: midHit.polyIndex,
        vertexIndex: midHit.insertIndex,
        index: midHit.insertIndex,
      };
      this.isDragging = true;
      this.dragStartStage = cloneStage(this.stage);
      this.dragLastPos = snapped;
      this.notify();
      return;
    }

    this.selection = null;
    this.notify();
  }

  public handlePointerMove(rawX: number, rawY: number): void {
    const snapped = this.snapCoord(rawX, rawY);
    this.hoverLogical = snapped;

    if (!this.isDragging || !this.selection) {
      this.onChange?.();
      return;
    }

    const dx = this.dragLastPos ? snapped.x - this.dragLastPos.x : 0;
    const dy = this.dragLastPos ? snapped.y - this.dragLastPos.y : 0;
    this.dragLastPos = snapped;

    if (this.selection.kind === 'vertex') {
      const poly = this.stage.playablePolygons[this.selection.polyIndex!];
      if (poly && poly.vertices[this.selection.vertexIndex!]) {
        poly.vertices[this.selection.vertexIndex!] = [snapped.x, snapped.y];
      }
    } else if (this.selection.kind === 'ball') {
      const b = this.stage.balls[this.selection.index];
      if (b) {
        b.x = snapped.x;
        b.y = snapped.y;
      }
    } else if (this.selection.kind === 'pocket') {
      const p = this.stage.pockets[this.selection.index];
      if (p) {
        p.x = snapped.x;
        p.y = snapped.y;
      }
    } else if (this.selection.kind === 'mechanic') {
      const m = this.stage.mechanics[this.selection.index];
      if (m) {
        if (m.type === 'bumper' || m.type === 'portal' || m.type === 'breakable') {
          m.x = snapped.x;
          m.y = snapped.y;
        } else if (m.type === 'boost') {
          m.x = Math.round(snapped.x - m.w * 0.5);
          m.y = Math.round(snapped.y - m.h * 0.5);
        } else if (m.type === 'gate' || m.type === 'mover') {
          m.x1 += dx;
          m.y1 += dy;
          m.x2 += dx;
          m.y2 += dy;
        }
      }
    }
    this.notify();
  }

  public handlePointerUp(): void {
    if (this.isDragging && this.dragStartStage) {
      this.pushUndo(this.dragStartStage);
      this.dragStartStage = null;
      this.isDragging = false;
      this.dragLastPos = null;
      this.notify();
    }
  }

  private placeMechanic(x: number, y: number): void {
    this.pushUndo();
    if (this.mechanicKind === 'bumper') {
      this.stage.mechanics.push({ type: 'bumper', x, y, r: 24, restitution: 1.25 });
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 1 };
      const mirrored = this.mirrorPoint(x, y);
      if (mirrored) {
        this.stage.mechanics.push({
          type: 'bumper',
          x: mirrored.x,
          y: mirrored.y,
          r: 24,
          restitution: 1.25,
        });
      }
    } else if (this.mechanicKind === 'portal') {
      // Automatically place linked Portal Pair (A <-> B) so orphaned portals cannot be created!
      const idA = `portal_${this.portalCounter}A`;
      const idB = `portal_${this.portalCounter}B`;
      this.portalCounter += 1;
      const bx = x + 180 < LOGICAL_WIDTH - 90 ? x + 180 : x - 180;
      this.stage.mechanics.push(
        { type: 'portal', id: idA, x, y, r: 24, targetId: idB, color: '#38bdf8' },
        { type: 'portal', id: idB, x: bx, y, r: 24, targetId: idA, color: '#f472b6' }
      );
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 2 };
    } else if (this.mechanicKind === 'boost') {
      this.stage.mechanics.push({
        type: 'boost',
        x: Math.round(x - 50),
        y: Math.round(y - 18),
        w: 100,
        h: 36,
        vx: 520,
        vy: 0,
      });
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 1 };
    } else if (this.mechanicKind === 'gate') {
      this.stage.mechanics.push({
        type: 'gate',
        x1: x,
        y1: y - 70,
        x2: x,
        y2: y + 70,
        allowDirX: 1,
        allowDirY: 0,
      });
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 1 };
    } else if (this.mechanicKind === 'breakable') {
      const id = `ice_${this.breakableCounter++}`;
      this.stage.mechanics.push({
        type: 'breakable',
        id,
        x,
        y,
        w: 24,
        h: 100,
        hp: 2,
      });
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 1 };
    } else if (this.mechanicKind === 'mover') {
      this.stage.mechanics.push({
        type: 'mover',
        x1: x,
        y1: y - 60,
        x2: x,
        y2: y + 60,
        moveX: 0,
        moveY: 160,
        speed: 1.6,
        phase: 0,
      });
      this.selection = { kind: 'mechanic', index: this.stage.mechanics.length - 1 };
    }
    this.notify();
  }

  private hitTest(x: number, y: number): EditorSelection | null {
    // 1. Vertices (highest priority for clean dragging)
    for (let pIdx = 0; pIdx < this.stage.playablePolygons.length; pIdx += 1) {
      const verts = this.stage.playablePolygons[pIdx].vertices;
      for (let vIdx = 0; vIdx < verts.length; vIdx += 1) {
        if (Math.hypot(x - verts[vIdx][0], y - verts[vIdx][1]) <= 13) {
          return { kind: 'vertex', polyIndex: pIdx, vertexIndex: vIdx, index: vIdx };
        }
      }
    }

    // 2. Balls
    for (let i = this.stage.balls.length - 1; i >= 0; i -= 1) {
      const b = this.stage.balls[i];
      if (Math.hypot(x - b.x, y - b.y) <= BALL_R + 5) {
        return { kind: 'ball', index: i };
      }
    }

    // 3. Pockets
    for (let i = this.stage.pockets.length - 1; i >= 0; i -= 1) {
      const p = this.stage.pockets[i];
      if (Math.hypot(x - p.x, y - p.y) <= p.r + 4) {
        return { kind: 'pocket', index: i };
      }
    }

    // 4. Mechanics
    for (let i = this.stage.mechanics.length - 1; i >= 0; i -= 1) {
      const m = this.stage.mechanics[i];
      if (m.type === 'bumper' || m.type === 'portal') {
        if (Math.hypot(x - m.x, y - m.y) <= m.r + 6) {
          return { kind: 'mechanic', index: i };
        }
      } else if (m.type === 'boost') {
        if (x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) {
          return { kind: 'mechanic', index: i };
        }
      } else if (m.type === 'breakable') {
        if (Math.abs(x - m.x) <= m.w * 0.5 + 8 && Math.abs(y - m.y) <= m.h * 0.5 + 8) {
          return { kind: 'mechanic', index: i };
        }
      } else if (m.type === 'gate' || m.type === 'mover') {
        const mx = (m.x1 + m.x2) * 0.5;
        const my = (m.y1 + m.y2) * 0.5;
        const halfLen = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) * 0.5;
        if (Math.hypot(x - mx, y - my) <= halfLen + 14) {
          return { kind: 'mechanic', index: i };
        }
      }
    }

    return null;
  }

  public deleteSelected(): void {
    if (!this.selection) return;
    this.pushUndo();

    if (this.selection.kind === 'vertex') {
      const pIdx = this.selection.polyIndex!;
      const poly = this.stage.playablePolygons[pIdx];
      if (poly) {
        if (poly.vertices.length <= 3) {
          // Delete whole polygon if dropping below triangle
          this.stage.playablePolygons.splice(pIdx, 1);
        } else {
          poly.vertices.splice(this.selection.vertexIndex!, 1);
        }
      }
    } else if (this.selection.kind === 'ball') {
      this.stage.balls.splice(this.selection.index, 1);
    } else if (this.selection.kind === 'pocket') {
      this.stage.pockets.splice(this.selection.index, 1);
    } else if (this.selection.kind === 'mechanic') {
      const m = this.stage.mechanics[this.selection.index];
      // If deleting a portal, also clean up its paired portal so no orphan remains
      if (m && m.type === 'portal') {
        const targetId = m.targetId;
        this.stage.mechanics = this.stage.mechanics.filter(
          (item, idx) =>
            idx !== this.selection!.index &&
            !(item.type === 'portal' && item.id === targetId)
        );
      } else {
        this.stage.mechanics.splice(this.selection.index, 1);
      }
    }
    this.selection = null;
    this.notify();
  }

  public updateStageMeta(patch: Partial<StageDefinition>): void {
    this.pushUndo();
    this.stage = { ...this.stage, ...patch };
    if (patch.parShots !== undefined) {
      const p = Math.max(1, Math.min(20, patch.parShots));
      this.stage.parShots = p;
      this.stage.starThresholds = [p, Math.max(1, p - 1), Math.max(1, p - 2)];
    }
    this.notify();
  }

  public updateSelectedEntity(updater: (stage: StageDefinition, sel: EditorSelection) => void): void {
    if (!this.selection) return;
    this.pushUndo();
    updater(this.stage, this.selection);
    this.notify();
  }

  public getSelectedMechanic(): MechanicDef | null {
    if (this.selection?.kind !== 'mechanic') return null;
    return this.stage.mechanics[this.selection.index] ?? null;
  }

  public exportNormalizedJSON(): string {
    const res = validateStage(this.stage);
    return JSON.stringify(res.normalizedStage, null, 2);
  }

  public importJSON(jsonText: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(jsonText) as Partial<StageDefinition>;
      if (!parsed || !Array.isArray(parsed.playablePolygons) || !Array.isArray(parsed.balls)) {
        return { ok: false, error: 'JSON must include playablePolygons and balls arrays.' };
      }
      const next: StageDefinition = {
        stageId: typeof parsed.stageId === 'number' ? parsed.stageId : Math.floor(1000 + Math.random() * 8999),
        title: typeof parsed.title === 'string' ? parsed.title : 'Imported Stage',
        world: typeof parsed.world === 'string' ? parsed.world : 'Custom Workshop',
        mode: parsed.mode === 'classic_8ball' ? 'classic_8ball' : 'puzzle_8ball',
        parShots: typeof parsed.parShots === 'number' ? parsed.parShots : 4,
        starThresholds: Array.isArray(parsed.starThresholds) && parsed.starThresholds.length === 3
          ? (parsed.starThresholds as [number, number, number])
          : [4, 3, 2],
        theme: parsed.theme ?? { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' },
        playablePolygons: parsed.playablePolygons,
        pockets: Array.isArray(parsed.pockets) ? parsed.pockets : [],
        mechanics: Array.isArray(parsed.mechanics) ? parsed.mechanics : [],
        balls: parsed.balls,
      };
      this.loadStage(next);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON syntax.' };
    }
  }
}
