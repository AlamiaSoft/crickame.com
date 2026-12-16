import { CushionChain, buildCushionChains } from './TableCompiler';
import { getCueSkinById } from './cues';
import {
  BALL_R,
  BALL_STYLES,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PhysicsBall,
  RenderSnapshot,
  resolveTableBaize,
} from './types';

export interface EditorOverlayData {
  gridSnap: number; // 0 = off, 10, 20
  mirrorMode: 'none' | 'horizontal' | 'vertical';
  activeDraftVertices: [number, number][];
  activeDraftWinding: 'CCW' | 'CW';
  hoverLogical: { x: number; y: number } | null;
  selected: {
    kind: 'vertex' | 'ball' | 'pocket' | 'mechanic';
    polyIndex?: number;
    vertexIndex?: number;
    index: number;
  } | null;
  warningPoints: Array<{ x: number; y: number; message: string }>;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export class Renderer2D {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private feltPattern: CanvasPattern | null = null;
  private lastFeltColor = '';
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;
  }

  public resize(width: number, height: number, tightFit = false): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    const isCompact = tightFit && (width < 900 || height < 620);
    const viewW = isCompact ? 1036 : 1132;
    const viewH = isCompact ? 608 : 708;
    const scaleX = width / viewW;
    const scaleY = height / viewH;
    this.scale = Math.min(scaleX, scaleY);
    this.offsetX = width * 0.5 - LOGICAL_WIDTH * 0.5 * this.scale;
    this.offsetY = height * 0.5 - LOGICAL_HEIGHT * 0.5 * this.scale;
  }

  public screenToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / Math.max(1e-5, this.scale),
      y: (sy - this.offsetY) / Math.max(1e-5, this.scale),
    };
  }

  private ensureFeltPattern(
    baseHex: string,
    weaveTint: string,
    isNeon: boolean
  ): CanvasPattern | null {
    const cacheKey = `${baseHex}|${weaveTint}|${isNeon ? 1 : 0}`;
    if (this.feltPattern && this.lastFeltColor === cacheKey) return this.feltPattern;
    this.lastFeltColor = cacheKey;
    const off = document.createElement('canvas');
    off.width = 96;
    off.height = 96;
    const octx = off.getContext('2d');
    if (!octx) return null;
    octx.fillStyle = baseHex;
    octx.fillRect(0, 0, 96, 96);
    // Subtle worsted baize weave grain
    for (let y = 0; y < 96; y += 2) {
      for (let x = 0; x < 96; x += 2) {
        const n = ((x * 37 + y * 17) % 19) / 19;
        octx.fillStyle =
          n > 0.5 ? (isNeon ? weaveTint : 'rgba(255,255,255,0.025)') : 'rgba(0,0,0,0.038)';
        octx.fillRect(x, y, 2, 2);
      }
    }
    if (isNeon) {
      octx.strokeStyle = weaveTint;
      octx.lineWidth = 1;
      octx.globalAlpha = 0.32;
      for (let i = -96; i < 192; i += 24) {
        octx.beginPath();
        octx.moveTo(i, 0);
        octx.lineTo(i + 96, 96);
        octx.stroke();
      }
      octx.globalAlpha = 1;
    }
    this.feltPattern = this.ctx.createPattern(off, 'repeat');
    return this.feltPattern;
  }

  public render(snap: RenderSnapshot, editorOverlay?: EditorOverlayData): void {
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = this.canvas.width / dpr;
    const cssH = this.canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    // World-themed billiard lounge backdrop (desktop/large screens only; clean minimal on mobile/tablet)
    this.drawWorldBackdrop(ctx, cssW, cssH, snap, Boolean(editorOverlay));

    // Transform into 1100 x 680 logical coordinate system with micro shake, slow-mo & varied outcome cinematics
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    const oc = !editorOverlay ? snap.outcomeCinematic : null;
    if (oc) {
      const t = oc.elapsed;
      const easeOut = 1 - Math.pow(1 - Math.min(1, t / 2.2), 3);
      if (oc.kind === 'win') {
        if (oc.variant === 'hero_orbit') {
          const z = 1 + easeOut * 0.11;
          const sway = Math.sin(t * 0.9) * 0.024 * easeOut;
          ctx.translate(oc.focusX, oc.focusY);
          ctx.rotate(sway);
          ctx.scale(z, z);
          ctx.translate(-oc.focusX, -oc.focusY);
        } else if (oc.variant === 'sky_crane') {
          const dip = Math.sin(Math.min(Math.PI, t * 1.15));
          const z = 1 + dip * 0.13 - easeOut * 0.03;
          ctx.translate(oc.focusX, oc.focusY);
          ctx.scale(z, z);
          ctx.translate(-oc.focusX, -oc.focusY);
        } else if (oc.variant === 'dolly_pan') {
          const panX = Math.sin(t * 0.72) * 28 * easeOut;
          const z = 1 + easeOut * 0.065;
          ctx.translate(LOGICAL_WIDTH * 0.5 + panX, LOGICAL_HEIGHT * 0.5);
          ctx.scale(z, z);
          ctx.translate(-LOGICAL_WIDTH * 0.5, -LOGICAL_HEIGHT * 0.5);
        } else {
          // pocket_spiral
          const z = 1 + easeOut * 0.14 * (1 - Math.min(0.45, t * 0.11));
          const twist = Math.sin(t * 0.65) * 0.032 * easeOut;
          ctx.translate(oc.focusX, oc.focusY);
          ctx.rotate(twist);
          ctx.scale(z, z);
          ctx.translate(-oc.focusX, -oc.focusY);
        }
      } else {
        if (oc.variant === 'slow_pullback') {
          const z = 1 - easeOut * 0.065;
          ctx.translate(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT * 0.5);
          ctx.scale(z, z);
          ctx.translate(-LOGICAL_WIDTH * 0.5, -LOGICAL_HEIGHT * 0.5);
        } else if (oc.variant === 'dutch_drop') {
          const z = 1 + easeOut * 0.04;
          const tilt = easeOut * 0.035;
          ctx.translate(oc.focusX, oc.focusY);
          ctx.rotate(tilt);
          ctx.scale(z, z);
          ctx.translate(-oc.focusX, -oc.focusY);
        } else {
          const drift = Math.sin(Math.min(Math.PI * 0.5, t * 0.55)) * 24;
          ctx.translate(-drift, easeOut * 8);
        }
      }
    } else if (!editorOverlay && snap.slowMoFocus && snap.slowMoFocus.intensity > 0.01) {
      const z = 1 + snap.slowMoFocus.intensity * 0.065;
      ctx.translate(snap.slowMoFocus.x, snap.slowMoFocus.y);
      ctx.scale(z, z);
      ctx.translate(-snap.slowMoFocus.x, -snap.slowMoFocus.y);
    }

    if (!editorOverlay && snap.cameraShake > 0.08) {
      const s = snap.cameraShake;
      const sx = Math.sin(snap.elapsed * 95) * s * 0.85;
      const sy = Math.cos(snap.elapsed * 113) * s * 0.85;
      ctx.translate(sx, sy);
    }

    const { stage, compiled, elapsed } = snap;
    const { rail, accent } = stage.theme;
    const isNeon = snap.tableVisualStyle !== 'classic_club';
    const baize = resolveTableBaize(snap.tableBaizeId, stage.theme.felt);
    const felt = baize.felt;
    const baseRail = isNeon ? '#2a1d19' : rail;

    // 1. Outer Table Casing (beveled thick wooden/obsidian rail body behind felt)
    ctx.save();
    ctx.shadowColor = isNeon ? 'rgba(0, 240, 255, 0.22)' : 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = isNeon ? 38 : 32;
    ctx.shadowOffsetY = 14;
    for (const outer of compiled.outerPolygons) {
      if (outer.length < 3) continue;
      this.tracePoly(ctx, outer);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 48;
      ctx.strokeStyle = isNeon ? '#140f14' : shadeHex(baseRail, 0.78);
      ctx.stroke();
    }
    ctx.restore();

    // Rail mid-tone bevel + metallic/brass inlay
    for (const outer of compiled.outerPolygons) {
      if (outer.length < 3) continue;
      this.tracePoly(ctx, outer);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 40;
      ctx.strokeStyle = baseRail;
      ctx.stroke();

      ctx.lineWidth = 30;
      ctx.strokeStyle = isNeon ? '#3b2922' : shadeHex(baseRail, 1.18);
      ctx.stroke();

      // Thin outer accent inlay pinstripe (brushed gold in GAMEPAD Neon)
      ctx.lineWidth = isNeon ? 2.4 : 2;
      ctx.strokeStyle = isNeon ? '#d4a353' : accent;
      ctx.globalAlpha = isNeon ? 0.58 : 0.42;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 2. Playable Felt Surface (even-odd fill with interior CW holes cut out)
    ctx.save();
    ctx.beginPath();
    for (const outer of compiled.outerPolygons) {
      this.appendPolySubpath(ctx, outer);
    }
    for (const hole of compiled.holePolygons) {
      this.appendPolySubpath(ctx, hole);
    }
    ctx.fillStyle = this.ensureFeltPattern(felt, baize.weaveTint, isNeon) || felt;
    ctx.fill('evenodd');

    // Overhead table lamp vignette clipped to felt
    ctx.clip('evenodd');
    const lamp = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.48,
      60,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      580
    );
    lamp.addColorStop(0, isNeon ? baize.lampTint : 'rgba(255, 255, 255, 0.10)');
    lamp.addColorStop(0.65, 'rgba(255, 255, 255, 0.0)');
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0.40)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle tournament baulk line, D-arc & GAMEPAD Neon etched center crest
    const b = compiled.bounds;
    const bw = b.maxX - b.minX;
    const bh = b.maxY - b.minY;
    const midX = (b.minX + b.maxX) * 0.5;
    const midY = (b.minY + b.maxY) * 0.5;

    if (isNeon) {
      // Luminous etched GAMEPAD geometric center crest (signature card-art look)
      ctx.save();
      ctx.translate(midX, midY);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.20)';
      ctx.lineWidth = 1.4;
      const rOut = Math.min(72, Math.min(bw, bh) * 0.18);
      ctx.beginPath();
      ctx.arc(0, 0, rOut, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, rOut * 0.68, 0, Math.PI * 2);
      ctx.stroke();

      // Rotated inner emblem square + diamond
      const sq = rOut * 0.46;
      ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
      ctx.beginPath();
      ctx.moveTo(0, -rOut * 0.92);
      ctx.lineTo(rOut * 0.92, 0);
      ctx.lineTo(0, rOut * 0.92);
      ctx.lineTo(-rOut * 0.92, 0);
      ctx.closePath();
      ctx.stroke();

      // Hairline center axes
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.11)';
      ctx.beginPath();
      ctx.moveTo(-bw * 0.48, 0);
      ctx.lineTo(bw * 0.48, 0);
      ctx.moveTo(0, -bh * 0.48);
      ctx.lineTo(0, bh * 0.48);
      ctx.stroke();
      ctx.restore();
    }

    if (stage.mode === 'classic_8ball' || (compiled.outerPolygons.length === 1 && compiled.holePolygons.length === 0)) {
      if (bw > 520 && bh > 280) {
        const headX = b.minX + bw * 0.24;
        const footX = b.minX + bw * 0.75;
        ctx.strokeStyle = isNeon ? 'rgba(0, 240, 255, 0.18)' : 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(headX, b.minY + 12);
        ctx.lineTo(headX, b.maxY - 12);
        ctx.stroke();

        // Baulk D-arc
        ctx.beginPath();
        ctx.arc(headX, midY, Math.min(62, bh * 0.16), Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();

        // Foot spot brass/cyan dot
        ctx.fillStyle = isNeon ? 'rgba(0, 240, 255, 0.34)' : 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.arc(footX, midY, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pocket Golf Tee Marker ring
    if (stage.mode === 'pocket_golf' && stage.golfMeta?.teePos) {
      const { x: tx, y: ty } = stage.golfMeta.teePos;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(tx, ty, BALL_R + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Floor Mechanics (Boost Pads & Portals drawn directly on the felt)
    this.drawBoostPads(ctx, snap, elapsed);
    this.drawPortals(ctx, snap, elapsed);
    ctx.restore();

    // 4. Interior Island Holes (raised smoked-walnut/obsidian or classic blocks)
    for (const hole of compiled.holePolygons) {
      if (hole.length < 3) continue;
      ctx.save();
      this.tracePoly(ctx, hole);
      ctx.fillStyle = isNeon ? '#1a141d' : shadeHex(rail, 0.72);
      ctx.shadowColor = isNeon ? 'rgba(0, 240, 255, 0.16)' : 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = isNeon ? '#342524' : shadeHex(rail, 1.25);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = isNeon ? '#eab85a' : accent;
      ctx.globalAlpha = isNeon ? 0.65 : 0.5;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Continuous Smooth Curved Cushion Edges & Dual GAMEPAD Neon LED Strips
    const chains = buildCushionChains(compiled.segments);
    const neonGrad = ctx.createLinearGradient(
      compiled.bounds.minX,
      0,
      compiled.bounds.maxX,
      0
    );
    neonGrad.addColorStop(0, '#00f0ff');
    neonGrad.addColorStop(0.5, '#38bdf8');
    neonGrad.addColorStop(1, '#ec4899');

    const traceChainAtOffset = (chain: CushionChain, outwardDist: number) => {
      const verts = chain.vertices;
      if (verts.length < 2) return;
      ctx.beginPath();
      for (let i = 0; i < verts.length; i += 1) {
        const v = verts[i];
        const px = v.x + v.ox * outwardDist;
        const py = v.y + v.oy * outwardDist;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      if (chain.closed) ctx.closePath();
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const chain of chains) {
      // Soft drop shadow onto playable felt (inward offset = -3)
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.lineWidth = 6;
      traceChainAtOffset(chain, -3);
      ctx.stroke();

      // Continuous smooth rubber cushion lip
      ctx.strokeStyle = shadeHex(felt, 1.42);
      ctx.lineWidth = 5;
      traceChainAtOffset(chain, 0);
      ctx.stroke();

      if (isNeon) {
        // Continuous inner glowing cyan -> magenta cushion LED strip
        ctx.save();
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 10;
        ctx.strokeStyle = neonGrad;
        ctx.globalAlpha = 0.88;
        ctx.lineWidth = 2.3;
        traceChainAtOffset(chain, 2.4);
        ctx.stroke();

        // Continuous outer apron neon underglow tube (follows circular curves smoothly!)
        if (!chain.isIsland) {
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 2.8;
          ctx.globalAlpha = 0.82;
          traceChainAtOffset(chain, 22.5);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Classic subtle crisp rim highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1.2;
        traceChainAtOffset(chain, 0);
        ctx.stroke();
      }

      // Pearl / Brass Diamond Rail Sights evenly inlaid on long straight outer rail segments
      if (!chain.isIsland) {
        for (const seg of chain.segments) {
          if (seg.length <= 135) continue;
          const segMidX = (seg.x1 + seg.x2) * 0.5;
          const ledColor = segMidX < LOGICAL_WIDTH * 0.54 ? '#00f0ff' : '#ec4899';
          const count = seg.length > 340 ? 3 : 2;
          const railAngle = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
          for (let d = 1; d <= count; d += 1) {
            const t = d / (count + 1);
            const dx = seg.x1 + (seg.x2 - seg.x1) * t - seg.nx * 14.5;
            const dy = seg.y1 + (seg.y2 - seg.y1) * t - seg.ny * 14.5;
            ctx.save();
            ctx.translate(dx, dy);
            ctx.rotate(railAngle);
            ctx.fillStyle = isNeon ? '#e0f2fe' : '#fef3c7';
            ctx.strokeStyle = isNeon ? ledColor : 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(4.4, 0);
            ctx.lineTo(0, 2.6);
            ctx.lineTo(-4.4, 0);
            ctx.lineTo(0, -2.6);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }
    ctx.restore();

    // 5b. Glowing Cushion Bounce Ripples
    if (snap.cushionRipples.length > 0) {
      ctx.save();
      for (const rip of snap.cushionRipples) {
        const progress = 1 - rip.life / rip.maxLife;
        const alpha = Math.max(0, 1 - progress);
        ctx.strokeStyle = rip.color;
        ctx.globalAlpha = alpha * 0.78;
        ctx.lineWidth = 2.4 * (1 - progress * 0.6);
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, 6 + progress * 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Pockets (Standard leather+brass & Hazard skull traps)
    this.drawPockets(ctx, snap, elapsed);

    // 7. Solid Interactive Mechanics (Gates, Breakables, Bumpers, Movers)
    this.drawGates(ctx, snap, elapsed);
    this.drawBreakables(ctx, snap);
    this.drawMovers(ctx, snap);
    this.drawBumpers(ctx, snap, elapsed);

    // 8. Aim Trajectory & Ghost Ball Guide
    if (!editorOverlay && snap.aimPreview && (snap.phase === 'aiming' || snap.phase === 'ai_thinking')) {
      this.drawAimPreview(ctx, snap);
    }

    // 9. Ball-in-Hand Placement Preview
    if (!editorOverlay && snap.phase === 'ball_in_hand' && snap.ballInHandPos) {
      const { x, y, valid } = snap.ballInHandPos;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, BALL_R + 6, 0, Math.PI * 2);
      ctx.strokeStyle = valid ? '#34d399' : '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.fillStyle = valid ? 'rgba(52, 211, 153, 0.16)' : 'rgba(244, 63, 94, 0.22)';
      ctx.fill();
      ctx.restore();
    }

    // 10. Billiard Balls (falling first, then active)
    for (const b of snap.balls) {
      if (b.pocketed && b.fallingT >= 0.99) continue;
      this.drawBall(ctx, b, felt);
    }

    // 11. Pro Cue Stick (Aiming pullback OR snappy 70ms forward strike follow-through)
    if (!editorOverlay) {
      if (snap.phase === 'aiming' || snap.phase === 'ai_thinking') {
        const cue = snap.balls.find((b) => b.num === 0 && !b.pocketed);
        if (cue) {
          this.drawCueStick(ctx, cue.x, cue.y, snap.aimAngle, snap.aimPower, snap.cueSkinId, 1, 0);
        }
      } else if (snap.strikeAnimT > 0 && snap.strikeCuePos) {
        const lungeOffset = -6 + snap.strikeAnimT * 28;
        const alpha = Math.min(1, snap.strikeAnimT * 2.2);
        this.drawCueStick(
          ctx,
          snap.strikeCuePos.x,
          snap.strikeCuePos.y,
          snap.strikeAngle,
          0,
          snap.cueSkinId,
          alpha,
          lungeOffset
        );
      }
    }

    // 12. Particles, Outcome Celebration Shockwaves & Floating Callouts
    this.drawParticles(ctx, snap);
    if (oc && oc.elapsed < 2.2) {
      const p1 = Math.min(1, oc.elapsed / 1.45);
      const e1 = 1 - Math.pow(1 - p1, 3);
      ctx.save();
      ctx.strokeStyle = oc.kind === 'win' ? oc.accentColor : '#f43f5e';
      ctx.globalAlpha = (1 - p1) * (oc.kind === 'win' ? 0.78 : 0.62);
      ctx.lineWidth = (oc.kind === 'win' ? 5 : 4) * (1 - p1 * 0.5);
      ctx.beginPath();
      ctx.arc(oc.focusX, oc.focusY, 20 + e1 * (oc.kind === 'win' ? 280 : 190), 0, Math.PI * 2);
      ctx.stroke();

      if (oc.kind === 'win' && oc.elapsed > 0.22) {
        const p2 = Math.min(1, (oc.elapsed - 0.22) / 1.55);
        const e2 = 1 - Math.pow(1 - p2, 3);
        ctx.strokeStyle = '#00f0ff';
        ctx.globalAlpha = (1 - p2) * 0.55;
        ctx.lineWidth = 3 * (1 - p2 * 0.5);
        ctx.beginPath();
        ctx.arc(oc.focusX, oc.focusY, 16 + e2 * 340, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.drawFloatingTexts(ctx, snap);

    // 13. Optional Level Editor Overlay
    if (editorOverlay) {
      this.drawEditorOverlay(ctx, snap, editorOverlay);
    }

    ctx.restore();

    // 14. Screen-space Win/Loss Celebratory Rim Sheen or Defeat Crimson Vignette
    if (oc) {
      ctx.save();
      ctx.scale(dpr, dpr);
      const fadeIn = Math.min(1, oc.elapsed / 0.5);
      const vig = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.5,
        Math.min(cssW, cssH) * 0.28,
        cssW * 0.5,
        cssH * 0.5,
        Math.max(cssW, cssH) * 0.72
      );
      if (oc.kind === 'win') {
        const pulse = 0.7 + 0.3 * Math.sin(oc.elapsed * 4.5);
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, `rgba(0, 240, 255, ${(0.18 * fadeIn * pulse).toFixed(3)})`);
      } else {
        const pulse = 0.75 + 0.25 * Math.sin(oc.elapsed * 3.2);
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, `rgba(190, 18, 60, ${(0.34 * fadeIn * pulse).toFixed(3)})`);
      }
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  private drawWorldBackdrop(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    snap: RenderSnapshot,
    isEditor: boolean
  ): void {
    const world = snap.stage.world || '';
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.46,
      30,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.8
    );

    if (world.includes('Portal')) {
      bgGrad.addColorStop(0, '#131632');
      bgGrad.addColorStop(0.55, '#090b1d');
      bgGrad.addColorStop(1, '#04050d');
    } else if (world.includes('Bumper')) {
      bgGrad.addColorStop(0, '#1c1028');
      bgGrad.addColorStop(0.55, '#0d0917');
      bgGrad.addColorStop(1, '#05040b');
    } else if (world.includes('Moving')) {
      bgGrad.addColorStop(0, '#1b1718');
      bgGrad.addColorStop(0.55, '#0e0d12');
      bgGrad.addColorStop(1, '#060609');
    } else {
      bgGrad.addColorStop(0, '#191512');
      bgGrad.addColorStop(0.55, '#0e0c0d');
      bgGrad.addColorStop(1, '#060608');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Keep rich architectural lounge/world props on Desktop/Large screens ONLY so mobile gets max stage focus
    if (snap.compactViewport || isEditor) return;

    ctx.save();
    if (world.includes('Portal')) {
      // Cosmic observatory astrolabe rings & starlight
      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i += 1) {
        const r = Math.min(cssW, cssH) * (0.42 + i * 0.12);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(snap.elapsed * (i % 2 === 0 ? 0.04 : -0.03) + i);
        ctx.setLineDash([18, 12, 4, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
      for (let i = 0; i < 36; i += 1) {
        const sx = ((i * 197.3) % 100) * 0.01 * cssW;
        const sy = ((i * 311.7) % 100) * 0.01 * cssH;
        const sz = (i % 3) * 0.7 + 0.8;
        ctx.beginPath();
        ctx.arc(sx, sy, sz, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (world.includes('Bumper')) {
      // Neon arcade parlor geometric grid
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.06)';
      ctx.lineWidth = 1;
      const step = 48;
      ctx.beginPath();
      for (let x = 0; x < cssW; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
      }
      for (let y = 0; y < cssH; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
      }
      ctx.stroke();
    } else if (world.includes('Moving')) {
      // Brushed slate industrial floor plates & rivets
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.05)';
      ctx.lineWidth = 1;
      const plate = 76;
      ctx.beginPath();
      for (let x = 0; x < cssW; x += plate) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
      }
      for (let y = 0; y < cssH; y += plate) {
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
      }
      ctx.stroke();
    } else {
      // Championship Lounge hardwood planks & warm pendant lamp pools
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.045)';
      ctx.lineWidth = 1;
      const plankH = 38;
      ctx.beginPath();
      for (let y = 0; y < cssH; y += plankH) {
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
      }
      ctx.stroke();

      // Subtle warm Tiffany overhead lamp spill on floor
      const warmPool = ctx.createRadialGradient(
        cssW * 0.5,
        cssH * 0.5,
        60,
        cssW * 0.5,
        cssH * 0.5,
        Math.max(cssW, cssH) * 0.55
      );
      warmPool.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
      warmPool.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = warmPool;
      ctx.fillRect(0, 0, cssW, cssH);
    }
    ctx.restore();
  }

  private tracePoly(ctx: CanvasRenderingContext2D, verts: [number, number][]): void {
    ctx.beginPath();
    this.appendPolySubpath(ctx, verts);
  }

  private appendPolySubpath(ctx: CanvasRenderingContext2D, verts: [number, number][]): void {
    if (verts.length === 0) return;
    ctx.moveTo(verts[0][0], verts[0][1]);
    for (let i = 1; i < verts.length; i += 1) {
      ctx.lineTo(verts[i][0], verts[i][1]);
    }
    ctx.closePath();
  }

  private drawBoostPads(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, elapsed: number): void {
    for (const m of snap.stage.mechanics) {
      if (m.type !== 'boost') continue;
      ctx.save();
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(m.x, m.y, m.w, m.h, 6);
      ctx.fill();
      ctx.stroke();

      // Animated directional chevrons
      const cx = m.x + m.w * 0.5;
      const cy = m.y + m.h * 0.5;
      const angle = Math.atan2(m.vy, m.vx);
      const len = Math.max(m.w, m.h);
      const wid = Math.min(m.w, m.h);
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const chevronCount = Math.max(2, Math.floor(len / 24));
      const phase = (elapsed * 3.2) % 1;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < chevronCount; i += 1) {
        const t = ((i + phase) / chevronCount) - 0.5;
        const px = t * (len - 16);
        const alpha = 1 - Math.abs(t * 2) * 0.65;
        ctx.globalAlpha = Math.max(0.2, alpha);
        const sz = Math.min(10, wid * 0.32);
        ctx.beginPath();
        ctx.moveTo(px - sz * 0.6, -sz);
        ctx.lineTo(px + sz * 0.6, 0);
        ctx.lineTo(px - sz * 0.6, sz);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPortals(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, elapsed: number): void {
    const portals = snap.stage.mechanics.filter((m) => m.type === 'portal');
    for (let idx = 0; idx < portals.length; idx += 1) {
      const p = portals[idx];
      if (p.type !== 'portal') continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      const dir = idx % 2 === 0 ? 1 : -1;

      // Wide luminous felt light spill (card-art swirling plasma vortex)
      const spill = ctx.createRadialGradient(0, 0, p.r * 0.25, 0, 0, p.r * 1.95);
      spill.addColorStop(0, `${p.color}cc`);
      spill.addColorStop(0.42, `${p.color}66`);
      spill.addColorStop(0.75, `${p.color}1a`);
      spill.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spill;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 1.95, 0, Math.PI * 2);
      ctx.fill();

      // Dark singularity core
      ctx.fillStyle = '#050812';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // Multi-layered plasma spiral arms
      ctx.rotate(elapsed * 2.8 * dir);
      ctx.strokeStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.lineCap = 'round';
      for (let k = 0; k < 4; k += 1) {
        const a0 = (k * Math.PI * 2) / 4;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.94, a0, a0 + 1.05);
        ctx.stroke();
      }
      ctx.rotate(-elapsed * 5.1 * dir);
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2.0;
      for (let k = 0; k < 3; k += 1) {
        const a0 = (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.56, a0, a0 + 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPockets(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, elapsed: number): void {
    const magnetOn = snap.activeBoosters.magnetPocket;
    const isGolf = snap.stage.mode === 'pocket_golf';
    const isNeon = snap.tableVisualStyle !== 'classic_club';
    const cueBall = snap.balls.find((b) => b.num === 0 && !b.pocketed);

    for (const p of snap.compiled.pockets) {
      ctx.save();
      ctx.translate(p.x, p.y);

      const isGolfCup = isGolf && p.type === 'standard';

      if (p.type === 'standard' && (magnetOn || isGolfCup)) {
        const pulse = isGolfCup
          ? 1.28 + 0.1 * Math.sin(elapsed * 5.2)
          : 1.22 + 0.08 * Math.sin(elapsed * 6);
        ctx.save();
        ctx.strokeStyle = isGolfCup ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.7)';
        ctx.shadowColor = isGolfCup ? '#34d399' : '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.lineWidth = isGolfCup ? 2.6 : 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, p.r * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Brushed gold/brass corner plate housing (wider machined brass look in GAMEPAD Neon)
      const plateR = isNeon && p.type === 'standard' ? p.r + 8.5 : p.r + 6.2;
      ctx.beginPath();
      ctx.arc(0, 0, plateR, 0, Math.PI * 2);
      if (p.type === 'hazard') {
        ctx.fillStyle = '#7f1d1d';
        ctx.fill();
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else if (isGolfCup) {
        const cupGrad = ctx.createLinearGradient(-p.r, -p.r, p.r, p.r);
        cupGrad.addColorStop(0, '#047857');
        cupGrad.addColorStop(0.4, '#fde68a');
        cupGrad.addColorStop(0.7, '#10b981');
        cupGrad.addColorStop(1, '#064e3b');
        ctx.fillStyle = cupGrad;
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else {
        const rimGrad = ctx.createLinearGradient(-plateR, -plateR, plateR, plateR);
        rimGrad.addColorStop(0, '#78350f');
        rimGrad.addColorStop(0.32, '#fef08a');
        rimGrad.addColorStop(0.62, '#d4a353');
        rimGrad.addColorStop(1, '#3b1d09');
        ctx.fillStyle = rimGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Deep recessed pocket well
      const wellGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, p.r);
      wellGrad.addColorStop(0, '#010205');
      wellGrad.addColorStop(0.72, '#070a12');
      wellGrad.addColorStop(1, p.type === 'hazard' ? '#450a0a' : isGolfCup ? '#064e3b' : '#18181b');
      ctx.fillStyle = wellGrad;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();

      // Pocket Golf Target Cup animated flagstick (smoothly fades/lifts as ball nears cup)
      if (isGolfCup) {
        const distToBall = cueBall ? Math.hypot(cueBall.x - p.x, cueBall.y - p.y) : 999;
        const flagAlpha = Math.max(0.18, Math.min(1, (distToBall - 24) / 62));
        const liftY = (1 - flagAlpha) * 16;
        ctx.save();
        ctx.globalAlpha = flagAlpha;
        ctx.translate(0, -liftY);

        // Glowing inner cup ring
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.65, 0, Math.PI * 2);
        ctx.stroke();

        // Flag pole
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(0, -34);
        ctx.stroke();

        // Animated pennant flag
        const wave = Math.sin(elapsed * 5.5) * 2.5;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(22, -26 + wave);
        ctx.lineTo(0, -18);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      // Hazard skull / cross-mark icon
      if (p.type === 'hazard') {
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        const s = p.r * 0.38;
        ctx.beginPath();
        ctx.moveTo(-s, -s);
        ctx.lineTo(s, s);
        ctx.moveTo(s, -s);
        ctx.lineTo(-s, s);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawGates(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, elapsed: number): void {
    for (const g of snap.gates) {
      const { x1, y1, x2, y2 } = g.def;
      ctx.save();
      // Emitter posts
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      for (const [px, py] of [
        [x1, y1],
        [x2, y2],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Laser barrier beam
      ctx.strokeStyle = g.pulse > 0.1 ? '#6ee7b7' : '#10b981';
      ctx.lineWidth = 3 + g.pulse * 3;
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 10;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -elapsed * 24;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // Directional allowance arrows along gate
      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const arrowAngle = Math.atan2(g.ny, g.nx);
      ctx.translate(mx, my);
      ctx.rotate(arrowAngle);
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -7);
      ctx.lineTo(7, 0);
      ctx.lineTo(-4, 7);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBreakables(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
    for (const br of snap.breakables) {
      if (br.hp <= 0) continue;
      const { x, y, w, h } = br.def;
      ctx.save();
      ctx.translate(x, y);

      const dmgRatio = 1 - br.hp / Math.max(1, br.maxHp);
      ctx.fillStyle = br.hitFlash > 0.1 ? '#e0f2fe' : 'rgba(125, 211, 252, 0.72)';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner ice facet shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(-w * 0.38, -h * 0.42, w * 0.25, h * 0.84);

      // Fracture cracks if damaged or multi-HP badge
      if (dmgRatio > 0) {
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, -h * 0.2);
        ctx.lineTo(w * 0.1, 0);
        ctx.lineTo(-w * 0.2, h * 0.25);
        ctx.moveTo(w * 0.1, 0);
        ctx.lineTo(w * 0.38, -h * 0.12);
        ctx.stroke();
      }

      // HP indicator number
      ctx.fillStyle = '#082f49';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(br.hp), 0, 0);
      ctx.restore();
    }
  }

  private drawMovers(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
    for (const mv of snap.movers) {
      ctx.save();
      // Subtle recessed floor travel track
      const midX0 = (mv.def.x1 + mv.def.x2) * 0.5;
      const midY0 = (mv.def.y1 + mv.def.y2) * 0.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(midX0, midY0);
      ctx.lineTo(midX0 + mv.def.moveX, midY0 + mv.def.moveY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid moving piston bar
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(mv.x1, mv.y1);
      ctx.lineTo(mv.x2, mv.y2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(mv.x1, mv.y1);
      ctx.lineTo(mv.x2, mv.y2);
      ctx.stroke();

      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(mv.x1, mv.y1);
      ctx.lineTo(mv.x2, mv.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBumpers(ctx: CanvasRenderingContext2D, snap: RenderSnapshot, elapsed: number): void {
    const isNeon = snap.tableVisualStyle !== 'classic_club';
    for (let idx = 0; idx < snap.bumpers.length; idx += 1) {
      const bmp = snap.bumpers[idx];
      const { x, y, r } = bmp.def;
      const scale = 1 + bmp.flash * 0.16;
      const isCyanDome = isNeon && idx % 2 === 0;
      const domeGlow = isCyanDome ? '#00f0ff' : '#f43f5e';
      const domeMid = isCyanDome ? '#2563eb' : '#e11d48';
      const domeDark = isCyanDome ? '#0c1e4a' : '#4c0519';

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Ground shadow + neon felt spill
      if (isNeon) {
        const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.65);
        halo.addColorStop(0, `${domeGlow}55`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(3, 5, r + 2, 0, Math.PI * 2);
      ctx.fill();

      // Chrome base & illuminated LED arcade dome
      const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      grad.addColorStop(0, bmp.flash > 0.1 ? '#ffffff' : isCyanDome ? '#bae6fd' : '#fda4af');
      grad.addColorStop(0.55, domeMid);
      grad.addColorStop(1, domeDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Chrome/gold collar rim
      ctx.strokeStyle = bmp.flash > 0.1 ? '#ffffff' : isNeon ? '#e2e8f0' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();

      const pulse = 0.54 + 0.08 * Math.sin(elapsed * 4.5 + x);
      ctx.fillStyle = '#090d1a';
      ctx.beginPath();
      ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = domeGlow;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawAimPreview(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
    const preview = snap.aimPreview;
    if (!preview) return;
    const isNeon = snap.tableVisualStyle !== 'classic_club';
    ctx.save();

    for (const seg of preview.segments) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      if (isNeon) {
        if (seg.kind === 'primary') {
          ctx.shadowColor = '#00f0ff';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = '#7ef9ff';
          ctx.lineWidth = 2.4;
        } else if (seg.kind === 'portal_out') {
          ctx.shadowColor = '#ec4899';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 5]);
        } else if (seg.kind === 'bounce1') {
          ctx.shadowColor = '#00f0ff';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#00f0ff';
          ctx.lineWidth = 2.0;
          ctx.setLineDash([8, 5]);
        } else {
          ctx.strokeStyle = 'rgba(167, 139, 250, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 6]);
        }
      } else {
        if (seg.kind === 'primary') {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
        } else if (seg.kind === 'portal_out') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
        } else if (seg.kind === 'bounce1') {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 6]);
        } else {
          ctx.strokeStyle = 'rgba(167, 139, 250, 0.58)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 6]);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // Crisp electric cyan laser starburst at primary rail-bounce vertex (card-art detail!)
    if (isNeon && preview.segments.length >= 2) {
      const p0 = preview.segments[0];
      ctx.save();
      ctx.translate(p0.x2, p0.y2);
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2;
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 4;
        const rLen = k % 2 === 0 ? 11 : 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -rLen, Math.sin(a) * -rLen);
        ctx.lineTo(Math.cos(a) * rLen, Math.sin(a) * rLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (preview.ghostBall) {
      ctx.save();
      ctx.strokeStyle = isNeon ? '#00f0ff' : 'rgba(255, 255, 255, 0.85)';
      ctx.fillStyle = isNeon ? 'rgba(0, 240, 255, 0.15)' : 'rgba(255, 255, 255, 0.14)';
      if (isNeon) {
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 10;
      }
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(preview.ghostBall.x, preview.ghostBall.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (preview.targetDeflect) {
      const td = preview.targetDeflect;
      const lineCol =
        td.alignQuality === 'pocket'
          ? '#34d399'
          : td.alignQuality === 'hazard'
            ? '#f43f5e'
            : '#00f0ff';
      ctx.save();
      ctx.shadowColor = lineCol;
      ctx.shadowBlur = td.alignQuality !== 'neutral' || isNeon ? 12 : 0;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = td.alignQuality === 'pocket' ? 3.0 : 2.4;
      ctx.beginPath();
      ctx.moveTo(td.x1, td.y1);
      ctx.lineTo(td.x2, td.y2);
      ctx.stroke();

      // Arrowhead
      const a = Math.atan2(td.y2 - td.y1, td.x2 - td.x1);
      ctx.fillStyle = lineCol;
      ctx.beginPath();
      ctx.moveTo(td.x2, td.y2);
      ctx.lineTo(td.x2 - Math.cos(a - 0.45) * 9.5, td.y2 - Math.sin(a - 0.45) * 9.5);
      ctx.lineTo(td.x2 - Math.cos(a + 0.45) * 9.5, td.y2 - Math.sin(a + 0.45) * 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (preview.cueDeflect) {
      const cd = preview.cueDeflect;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cd.x1, cd.y1);
      ctx.lineTo(cd.x2, cd.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, b: PhysicsBall, feltHex: string): void {
    const style = BALL_STYLES[b.num] ?? BALL_STYLES[1];
    const scale = b.pocketed ? Math.max(0.15, 1 - b.fallingT * 0.85) : 1;
    const alpha = b.pocketed ? Math.max(0, 1 - b.fallingT) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);

    // Directional overhead lamp shadow (subtle cast away from table center)
    const shX = 2.2 + ((b.x - LOGICAL_WIDTH * 0.5) / LOGICAL_WIDTH) * 4.5;
    const shY = 3.2 + ((b.y - LOGICAL_HEIGHT * 0.5) / LOGICAL_HEIGHT) * 4.5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
    ctx.beginPath();
    ctx.ellipse(shX, shY, BALL_R * 0.98, BALL_R * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base phenolic resin sphere clip
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
    ctx.clip();

    if (style.stripe) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
      ctx.fillStyle = style.color;
      ctx.fillRect(-BALL_R, -BALL_R * 0.56, BALL_R * 2, BALL_R * 1.12);
    } else {
      ctx.fillStyle = style.color;
      ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);
    }

    // Number medallion for object balls
    if (b.num !== 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, BALL_R * 0.46, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.lineWidth = 0.7;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '800 9.5px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(b.num), 0, 0.6);
    } else {
      // Pro cue-ball red training spot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(3.5, -2.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spherical studio shading + felt-tinted underside bounce
    const shade = ctx.createRadialGradient(
      -BALL_R * 0.34,
      -BALL_R * 0.38,
      BALL_R * 0.08,
      0,
      0,
      BALL_R
    );
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    shade.addColorStop(0.28, 'rgba(255, 255, 255, 0.06)');
    shade.addColorStop(0.75, 'rgba(0, 0, 0, 0.14)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
    ctx.fillStyle = shade;
    ctx.fillRect(-BALL_R, -BALL_R, BALL_R * 2, BALL_R * 2);

    // Subtle felt bounce light along lower rim
    ctx.strokeStyle = feltHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, BALL_R - 1.1, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Crisp Aramith dual softbox catchlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.ellipse(-BALL_R * 0.35, -BALL_R * 0.38, BALL_R * 0.22, BALL_R * 0.13, -0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(BALL_R * 0.38, -BALL_R * 0.42, BALL_R * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Crisp rim outline
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawCueStick(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    angle: number,
    power01: number,
    cueSkinId: string,
    alpha: number,
    extraOffset: number
  ): void {
    const skin = getCueSkinById(cueSkinId);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    const pullback = Math.max(BALL_R - 8, BALL_R + 10 + power01 * 78 + extraOffset);
    const cueLen = 278;

    // Ground shadow
    ctx.save();
    ctx.translate(0, 6.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.moveTo(-pullback, -2.8);
    ctx.lineTo(-pullback - cueLen, -6.2);
    ctx.lineTo(-pullback - cueLen, 6.2);
    ctx.lineTo(-pullback, 2.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Multi-segment tapered Pro Cue body
    const grad = ctx.createLinearGradient(-pullback, 0, -pullback - cueLen, 0);
    grad.addColorStop(0, skin.tipColor);
    grad.addColorStop(0.022, skin.ferruleColor);
    grad.addColorStop(0.055, skin.shaftLight);
    grad.addColorStop(0.53, skin.shaftDark);
    grad.addColorStop(0.555, skin.collarColor);
    grad.addColorStop(0.585, skin.buttPrimary);
    grad.addColorStop(0.92, skin.buttAccent);
    grad.addColorStop(1, '#090b10');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-pullback, -2.5);
    ctx.lineTo(-pullback - cueLen, -5.8);
    ctx.lineTo(-pullback - cueLen, 5.8);
    ctx.lineTo(-pullback, 2.5);
    ctx.closePath();
    ctx.fill();

    // Specular varnish highlight ridge OR glowing electric cyan laser trace on GAMEPAD Pulse cue!
    if (cueSkinId === 'gamepad_pulse') {
      ctx.save();
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-pullback - 4, -1.6);
      ctx.lineTo(-pullback - cueLen + 8, -3.5);
      ctx.moveTo(-pullback - 4, 1.6);
      ctx.lineTo(-pullback - cueLen + 8, 3.5);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-pullback - 8, -1.2);
      ctx.lineTo(-pullback - cueLen + 6, -3.1);
      ctx.stroke();
    }

    // Craft diamond inlays on butt section
    ctx.fillStyle = skin.inlayColor;
    for (const frac of [0.66, 0.74, 0.82]) {
      const ix = -pullback - cueLen * frac;
      ctx.beginPath();
      ctx.moveTo(ix + 5, 0);
      ctx.lineTo(ix, 2.2);
      ctx.lineTo(ix - 5, 0);
      ctx.lineTo(ix, -2.2);
      ctx.closePath();
      ctx.fill();
    }

    // Power tension indicator behind cue tip when pulling
    if (power01 > 0.05) {
      ctx.strokeStyle =
        power01 > 0.78 ? '#f43f5e' : power01 > 0.45 ? '#fbbf24' : skin.chalkColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-BALL_R - 4, 0);
      ctx.lineTo(-pullback + 2, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
    for (const p of snap.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.shape === 'smoke') {
        ctx.globalAlpha = alpha * 0.42;
        const smokeGrad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, p.size);
        smokeGrad.addColorStop(0, p.color);
        smokeGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = smokeGrad;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'ring') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, (1 - alpha) * 28 + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.rotate(p.vx * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, p.size * 0.6);
        ctx.lineTo(-p.size * 0.7, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, snap: RenderSnapshot): void {
    for (const ft of snap.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 15px "Outfit", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private drawEditorOverlay(
    ctx: CanvasRenderingContext2D,
    snap: RenderSnapshot,
    ov: EditorOverlayData
  ): void {
    ctx.save();

    // Grid lines
    if (ov.gridSnap > 0) {
      const step = ov.gridSnap;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= LOGICAL_WIDTH; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, LOGICAL_HEIGHT);
      }
      for (let y = 0; y <= LOGICAL_HEIGHT; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(LOGICAL_WIDTH, y);
      }
      ctx.stroke();
    }

    // Symmetry axis line
    if (ov.mirrorMode === 'horizontal') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH * 0.5, 0);
      ctx.lineTo(LOGICAL_WIDTH * 0.5, LOGICAL_HEIGHT);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (ov.mirrorMode === 'vertical') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_HEIGHT * 0.5);
      ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Polygon vertices & midpoint split handles
    snap.stage.playablePolygons.forEach((poly, pIdx) => {
      const color = poly.winding === 'CCW' ? '#38bdf8' : '#f472b6';
      const verts = poly.vertices;
      for (let vIdx = 0; vIdx < verts.length; vIdx += 1) {
        const [vx, vy] = verts[vIdx];
        const [nx, ny] = verts[(vIdx + 1) % verts.length];
        const isSel =
          ov.selected?.kind === 'vertex' &&
          ov.selected.polyIndex === pIdx &&
          ov.selected.vertexIndex === vIdx;

        // Midpoint split indicator
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc((vx + nx) * 0.5, (vy + ny) * 0.5, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Vertex handle
        ctx.fillStyle = isSel ? '#fbbf24' : color;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(vx, vy, isSel ? 7.5 : 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    });

    // Selected entity highlight ring
    if (ov.selected && ov.selected.kind !== 'vertex') {
      let sx = 0;
      let sy = 0;
      let sr = 24;
      let found = false;
      if (ov.selected.kind === 'ball') {
        const b = snap.stage.balls[ov.selected.index];
        if (b) {
          sx = b.x;
          sy = b.y;
          sr = BALL_R + 7;
          found = true;
        }
      } else if (ov.selected.kind === 'pocket') {
        const p = snap.stage.pockets[ov.selected.index];
        if (p) {
          sx = p.x;
          sy = p.y;
          sr = p.r + 8;
          found = true;
        }
      } else if (ov.selected.kind === 'mechanic') {
        const m = snap.stage.mechanics[ov.selected.index];
        if (m) {
          found = true;
          if (m.type === 'bumper' || m.type === 'portal') {
            sx = m.x;
            sy = m.y;
            sr = m.r + 8;
          } else if (m.type === 'boost') {
            sx = m.x + m.w * 0.5;
            sy = m.y + m.h * 0.5;
            sr = Math.max(m.w, m.h) * 0.55 + 6;
          } else if (m.type === 'breakable') {
            sx = m.x;
            sy = m.y;
            sr = Math.max(m.w, m.h) * 0.55 + 6;
          } else if (m.type === 'gate' || m.type === 'mover') {
            sx = (m.x1 + m.x2) * 0.5;
            sy = (m.y1 + m.y2) * 0.5;
            sr = Math.hypot(m.x2 - m.x1, m.y2 - m.y1) * 0.5 + 10;
          }
        }
      }
      if (found) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Active polygon draft line
    if (ov.activeDraftVertices.length > 0) {
      const col = ov.activeDraftWinding === 'CCW' ? '#38bdf8' : '#f472b6';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ov.activeDraftVertices[0][0], ov.activeDraftVertices[0][1]);
      for (let i = 1; i < ov.activeDraftVertices.length; i += 1) {
        ctx.lineTo(ov.activeDraftVertices[i][0], ov.activeDraftVertices[i][1]);
      }
      if (ov.hoverLogical) {
        ctx.lineTo(ov.hoverLogical.x, ov.hoverLogical.y);
      }
      ctx.stroke();

      ov.activeDraftVertices.forEach(([vx, vy], idx) => {
        ctx.fillStyle = idx === 0 ? '#fbbf24' : col;
        ctx.beginPath();
        ctx.arc(vx, vy, idx === 0 ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Validation warning pins
    for (const w of ov.warningPoints) {
      ctx.strokeStyle = '#f43f5e';
      ctx.fillStyle = 'rgba(244, 63, 94, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}
