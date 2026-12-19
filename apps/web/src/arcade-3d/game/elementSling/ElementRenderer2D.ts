import {
  BlockRuntime,
  ElementRenderSnapshot,
  GROUND_Y,
  ORB_SPECS,
  OrbElement,
  ProjectileRuntime,
  SLING_X,
  SLING_Y,
  WORLD_H,
  WORLD_W,
} from './types';

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

export class ElementRenderer2D {
  private transform: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    width: WORLD_W,
    height: WORLD_H,
  };

  public getTransform(): ViewportTransform {
    return this.transform;
  }

  public clientToWorld(
    clientX: number,
    clientY: number,
    canvas: HTMLCanvasElement
  ): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    return {
      x: (cx - this.transform.offsetX) / this.transform.scale,
      y: (cy - this.transform.offsetY) / this.transform.scale,
    };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    snap: ElementRenderSnapshot
  ): void {
    const scale = Math.min(cssW / WORLD_W, cssH / WORLD_H);
    const offsetX = (cssW - WORLD_W * scale) * 0.5;
    const offsetY = (cssH - WORLD_H * scale) * 0.5;
    this.transform = { scale, offsetX, offsetY, width: cssW, height: cssH };

    // Fill outer letterbox cleanly
    ctx.save();
    ctx.fillStyle = '#070b13';
    ctx.fillRect(0, 0, cssW, cssH);

    // Apply responsive world transform + impact shake
    ctx.translate(offsetX + snap.shakeX * scale, offsetY + snap.shakeY * scale);
    ctx.scale(scale, scale);

    // Clip to logical world frame
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    this.drawBackdrop(ctx, snap);
    this.drawDeck(ctx, snap);
    this.drawSlingshotBack(ctx, snap);
    this.drawTrajectory(ctx, snap);
    this.drawBlocks(ctx, snap);
    this.drawMagnetTethers(ctx, snap);
    this.drawProjectiles(ctx, snap);
    this.drawSlingshotFront(ctx, snap);
    this.drawShockwaves(ctx, snap);
    this.drawParticles(ctx, snap);
    this.drawCallouts(ctx, snap);
    this.drawOverlays(ctx, snap);

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    // Deep industrial night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#070b14');
    sky.addColorStop(0.58, '#0d1526');
    sky.addColorStop(1, snap.feverActive ? '#1e1912' : '#131d31');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle foundry horizon glow behind tower zone
    const glow = ctx.createRadialGradient(890, GROUND_Y - 110, 20, 890, GROUND_Y - 110, 420);
    if (snap.feverActive) {
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.14)');
      glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.06)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.04)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WORLD_W, GROUND_Y);

    // Architectural gantry steel silhouettes in background
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 2;

    // Far left industrial stacks
    ctx.fillRect(58, 180, 46, GROUND_Y - 180);
    ctx.fillRect(128, 250, 32, GROUND_Y - 250);
    ctx.fillRect(1140, 150, 56, GROUND_Y - 150);
    ctx.fillRect(1082, 240, 38, GROUND_Y - 240);

    // Overhead crane truss
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(WORLD_W, 96);
    ctx.moveTo(0, 128);
    ctx.lineTo(WORLD_W, 128);
    for (let x = 0; x < WORLD_W; x += 64) {
      ctx.moveTo(x, 96);
      ctx.lineTo(x + 32, 128);
      ctx.lineTo(x + 64, 96);
    }
    ctx.stroke();

    // Subtle elevation grid lines in demolition zone
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    for (let y = GROUND_Y - 100; y >= 180; y -= 100) {
      ctx.beginPath();
      ctx.moveTo(520, y);
      ctx.lineTo(1230, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDeck(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    // Main obsidian steel floor
    const deckGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
    deckGrad.addColorStop(0, '#1e293b');
    deckGrad.addColorStop(0.18, '#111827');
    deckGrad.addColorStop(1, '#070a11');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);

    // Top steel deck lip highlight
    ctx.fillStyle = snap.feverActive ? '#facc15' : '#38bdf8';
    ctx.globalAlpha = snap.feverActive ? 0.65 : 0.32;
    ctx.fillRect(0, GROUND_Y, WORLD_W, 2.5);
    ctx.globalAlpha = 1;

    // Subtle steel plates & rivets
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1.5;
    for (let x = 64; x < WORLD_W; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 4);
      ctx.lineTo(x, WORLD_H);
      ctx.stroke();

      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.arc(x + 12, GROUND_Y + 14, 2.5, 0, Math.PI * 2);
      ctx.arc(x - 12, GROUND_Y + 14, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slingshot mounting plinth
    ctx.fillStyle = '#273449';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(SLING_X - 48, GROUND_Y);
    ctx.lineTo(SLING_X - 36, GROUND_Y - 18);
    ctx.lineTo(SLING_X + 36, GROUND_Y - 18);
    ctx.lineTo(SLING_X + 48, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Demolition zone floor marker line
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(540, GROUND_Y + 26);
    ctx.lineTo(1220, GROUND_Y + 26);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawSlingshotBack(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    const spec = ORB_SPECS[snap.selectedElement];
    const bandColor = snap.feverActive ? '#facc15' : spec.color;
    const loadedX = snap.aim.active ? snap.aim.pullX : SLING_X;
    const loadedY = snap.aim.active ? snap.aim.pullY : SLING_Y;

    // Back fork prong
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(SLING_X, GROUND_Y - 16);
    ctx.lineTo(SLING_X, SLING_Y + 34);
    ctx.lineTo(SLING_X + 18, SLING_Y - 12);
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(SLING_X + 18, SLING_Y - 12);
    ctx.lineTo(SLING_X + 2, SLING_Y + 34);
    ctx.stroke();

    // Back elastic strap
    if (snap.ammoLeft > 0 || snap.feverActive) {
      ctx.strokeStyle = bandColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(SLING_X + 16, SLING_Y - 8);
      ctx.lineTo(loadedX, loadedY);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSlingshotFront(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    const spec = ORB_SPECS[snap.selectedElement];
    const bandColor = snap.feverActive ? '#facc15' : spec.color;
    const showLoaded =
      (snap.phase === 'aiming' && snap.ammoLeft > 0) ||
      (snap.feverActive && snap.phase !== 'victory' && snap.phase !== 'defeat');
    const loadedX = snap.aim.active ? snap.aim.pullX : SLING_X;
    const loadedY = snap.aim.active ? snap.aim.pullY : SLING_Y;

    ctx.save();
    // Draw loaded elemental orb in cradle
    if (showLoaded) {
      this.drawOrbVisual(
        ctx,
        loadedX,
        loadedY,
        spec.radius,
        snap.selectedElement,
        snap.time,
        snap.feverActive,
        false
      );
    }

    // Front elastic strap
    if (showLoaded) {
      ctx.strokeStyle = bandColor;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(SLING_X - 18, SLING_Y - 6);
      ctx.lineTo(loadedX, loadedY);
      ctx.stroke();
    }

    // Front fork prong
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(SLING_X, GROUND_Y - 16);
    ctx.lineTo(SLING_X, SLING_Y + 36);
    ctx.lineTo(SLING_X - 18, SLING_Y - 10);
    ctx.stroke();

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(SLING_X, GROUND_Y - 18);
    ctx.lineTo(SLING_X, SLING_Y + 34);
    ctx.lineTo(SLING_X - 18, SLING_Y - 10);
    ctx.stroke();

    // Metallic rim glint
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(SLING_X - 3, SLING_Y + 32);
    ctx.lineTo(SLING_X - 20, SLING_Y - 10);
    ctx.stroke();

    // Subtle pull hint ring when idle on aiming
    if (showLoaded && !snap.aim.active) {
      const pulse = 0.35 + Math.sin(snap.time * 4.5) * 0.2;
      ctx.strokeStyle = snap.feverActive ? '#facc15' : spec.glow;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(SLING_X, SLING_Y, 34 + Math.sin(snap.time * 4) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawTrajectory(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    if (!snap.aim.active || snap.aim.points.length === 0) return;
    const spec = ORB_SPECS[snap.selectedElement];
    const color = snap.feverActive ? '#facc15' : spec.glow;

    ctx.save();
    for (let i = 0; i < snap.aim.points.length; i++) {
      const pt = snap.aim.points[i];
      const frac = 1 - i / snap.aim.points.length;
      ctx.globalAlpha = 0.16 + frac * 0.72;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.6 + frac * 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBlocks(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    for (const b of snap.blocks) {
      if (b.destroyed) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      const hw = b.w * 0.5;
      const hh = b.h * 0.5;
      const hpRatio = Math.max(0, b.hp / b.maxHp);

      if (b.material === 'wood') {
        this.drawWoodBlock(ctx, hw, hh, b, hpRatio, snap.time);
      } else if (b.material === 'glass') {
        this.drawGlassBlock(ctx, hw, hh, b, hpRatio);
      } else if (b.material === 'ice') {
        this.drawIceBlock(ctx, hw, hh, b, hpRatio);
      } else if (b.material === 'metal') {
        this.drawMetalBlock(ctx, hw, hh, b, snap.time);
      } else if (b.material === 'tnt') {
        this.drawTntBlock(ctx, hw, hh, b, snap.time);
      } else if (b.material === 'stone') {
        this.drawStoneBlock(ctx, hw, hh, b, hpRatio);
      } else if (b.material === 'target') {
        this.drawTargetCore(ctx, hw, hh, b, snap.time);
      }

      // Hit flash overlay
      if (b.hitFlash > 0.05) {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.hitFlash * 0.45})`;
        ctx.fillRect(-hw, -hh, b.w, b.h);
      }

      // Cryo frost rim on frozen non-glass blocks
      if (b.frozen && b.material !== 'glass' && b.material !== 'ice') {
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-hw + 1, -hh + 1, b.w - 2, b.h - 2);
      } else if (b.heatedTimer > 0 && b.material === 'stone') {
        ctx.strokeStyle = `rgba(255, 123, 41, ${0.65 + Math.sin(snap.time * 12) * 0.25})`;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(-hw + 1, -hh + 1, b.w - 2, b.h - 2);
      }

      ctx.restore();
    }
  }

  private drawWoodBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    hpRatio: number,
    time: number
  ): void {
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    if (b.burning) {
      grad.addColorStop(0, '#7c2d12');
      grad.addColorStop(0.5, '#9a3412');
      grad.addColorStop(1, '#431407');
    } else {
      grad.addColorStop(0, '#c07a3b');
      grad.addColorStop(0.5, '#9e5d28');
      grad.addColorStop(1, '#784118');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Wood grain lines
    ctx.strokeStyle = b.burning ? 'rgba(255, 160, 60, 0.35)' : 'rgba(58, 28, 8, 0.38)';
    ctx.lineWidth = 1.2;
    const vertical = b.h > b.w;
    if (vertical) {
      for (let x = -hw + 6; x < hw - 3; x += 6) {
        ctx.beginPath();
        ctx.moveTo(x, -hh + 2);
        ctx.lineTo(x, hh - 2);
        ctx.stroke();
      }
    } else {
      for (let y = -hh + 5; y < hh - 3; y += 5) {
        ctx.beginPath();
        ctx.moveTo(-hw + 2, y);
        ctx.lineTo(hw - 2, y);
        ctx.stroke();
      }
    }

    // Outline
    ctx.strokeStyle = b.burning ? '#ff7b29' : '#4a250d';
    ctx.lineWidth = b.burning ? 2.2 : 1.6;
    ctx.strokeRect(-hw + 0.5, -hh + 0.5, b.w - 1, b.h - 1);

    // Damage cracks
    if (hpRatio < 0.72) {
      this.drawCracks(ctx, hw, hh, 1 - hpRatio, '#291205');
    }

    // Flickering flames when ignited!
    if (b.burning) {
      const flames = Math.max(2, Math.floor((b.w + b.h) / 36));
      for (let i = 0; i < flames; i++) {
        const fx = -hw + ((i + 0.5) / flames) * b.w;
        const flick = Math.sin(time * 22 + i * 2.1 + b.id) * 4;
        ctx.fillStyle = '#ff6b1a';
        ctx.beginPath();
        ctx.moveTo(fx - 6, -hh);
        ctx.quadraticCurveTo(fx + flick * 0.4, -hh - 16 - Math.abs(flick), fx + 6, -hh);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(fx - 3, -hh);
        ctx.quadraticCurveTo(fx + flick * 0.2, -hh - 9, fx + 3, -hh);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  private drawGlassBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    hpRatio: number
  ): void {
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.52)');
    grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
    grad.addColorStop(1, 'rgba(14, 165, 233, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Crisp diagonal glass sheen
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-hw + 4, -hh + Math.min(b.h * 0.55, 18));
    ctx.lineTo(-hw + Math.min(b.w * 0.55, 18), -hh + 4);
    ctx.stroke();

    // Beveled crystal frame
    ctx.strokeStyle = b.frozen ? '#e0f2fe' : '#7dd3fc';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6);

    if (hpRatio < 0.85) {
      this.drawCracks(ctx, hw, hh, 1 - hpRatio, '#e0f2fe');
    }
  }

  private drawIceBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    hpRatio: number
  ): void {
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.55, '#7dd3fc');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Internal glacier facet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.moveTo(-hw + 3, -hh + 3);
    ctx.lineTo(hw - 3, -hh + 3);
    ctx.lineTo(-hw + 3, hh * 0.35);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6);

    if (hpRatio < 0.8) {
      this.drawCracks(ctx, hw, hh, 1 - hpRatio, '#0c4a6e');
    }
  }

  private drawMetalBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    time: number
  ): void {
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Recessed I-beam web
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hw + 4, -hh + 4, Math.max(2, b.w - 8), Math.max(2, b.h - 8));

    // Rivets
    ctx.fillStyle = '#cbd5e1';
    const vertical = b.h > b.w;
    if (vertical) {
      for (let y = -hh + 10; y <= hh - 10; y += 22) {
        ctx.beginPath();
        ctx.arc(0, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let x = -hw + 12; x <= hw - 12; x += 26) {
        ctx.beginPath();
        ctx.arc(x, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Metallic magnetic edge highlight
    ctx.strokeStyle =
      b.magnetized > 0
        ? `rgba(192, 132, 252, ${0.65 + Math.sin(time * 28) * 0.35})`
        : '#94a3b8';
    ctx.lineWidth = b.magnetized > 0 ? 3 : 1.8;
    ctx.strokeRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6);
  }

  private drawTntBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    time: number
  ): void {
    const armed = b.fuseTimer > 0;
    const pulse = armed ? 0.5 + 0.5 * Math.sin(time * 42) : 0;

    // Crimson explosive body
    ctx.fillStyle = armed && pulse > 0.5 ? '#ff7b29' : '#be123c';
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Hazard top & bottom trim
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-hw + 2, -hh + 2, b.w - 4, 5);
    ctx.fillRect(-hw + 2, hh - 7, b.w - 4, 5);

    // Dark center stencil band
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-hw + 2, -9, b.w - 4, 18);

    // Crisp TNT lettering
    ctx.fillStyle = armed ? '#fef08a' : '#fda4af';
    ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 0.5);

    ctx.strokeStyle = armed ? '#fde047' : '#fb7185';
    ctx.lineWidth = armed ? 2.4 : 1.8;
    ctx.strokeRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6);
  }

  private drawStoneBlock(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    b: BlockRuntime,
    hpRatio: number
  ): void {
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.5, '#475569');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, b.w, b.h);

    // Chiseled top bevel
    ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.fillRect(-hw + 2, -hh + 2, b.w - 4, 4);

    // Subtle stone joint line
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -hh + 2);
    ctx.lineTo(0, hh - 2);
    ctx.stroke();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6);

    if (hpRatio < 0.78) {
      this.drawCracks(ctx, hw, hh, 1 - hpRatio, '#0f172a');
    }
  }

  private drawTargetCore(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    _b: BlockRuntime,
    time: number
  ): void {
    const r = Math.min(hw, hh);
    const pulse = 0.88 + Math.sin(time * 5.2) * 0.12;

    // Subtle warm outer aura
    const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Octagonal brass housing
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * r * 0.95;
      const py = Math.sin(a) * r * 0.95;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Luminous golden core center
    const coreGrad = ctx.createRadialGradient(-2, -2, 2, 0, 0, r * 0.65 * pulse);
    coreGrad.addColorStop(0, '#fef9c3');
    coreGrad.addColorStop(0.55, '#facc15');
    coreGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCracks(
    ctx: CanvasRenderingContext2D,
    hw: number,
    hh: number,
    severity: number,
    color: string
  ): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.4, -hh * 0.5);
    ctx.lineTo(0, -hh * 0.05);
    ctx.lineTo(hw * 0.35, hh * 0.4);
    if (severity > 0.45) {
      ctx.moveTo(0, -hh * 0.05);
      ctx.lineTo(-hw * 0.45, hh * 0.35);
    }
    ctx.stroke();
  }

  private drawMagnetTethers(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    if (snap.tethers.length === 0) return;
    ctx.save();
    for (const t of snap.tethers) {
      const dx = t.toX - t.fromX;
      const dy = t.toY - t.fromY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const segments = 6;

      ctx.strokeStyle = `rgba(192, 132, 252, ${0.45 + t.intensity * 0.5})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(t.fromX, t.fromY);
      for (let i = 1; i < segments; i++) {
        const u = i / segments;
        const jitter = Math.sin(snap.time * 42 + i * 2.9 + t.toX) * 9 * t.intensity;
        ctx.lineTo(t.fromX + dx * u + nx * jitter, t.fromY + dy * u + ny * jitter);
      }
      ctx.lineTo(t.toX, t.toY);
      ctx.stroke();

      // Inner electric cyan core filament
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.4 + t.intensity * 0.5})`;
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    for (const p of snap.projectiles) {
      if (!p.active) continue;
      this.drawProjectileTrail(ctx, p);
      this.drawOrbVisual(
        ctx,
        p.x,
        p.y,
        p.radius,
        p.element,
        snap.time,
        p.feverShot,
        p.magnetActive
      );
    }
  }

  private drawProjectileTrail(ctx: CanvasRenderingContext2D, p: ProjectileRuntime): void {
    if (p.trail.length < 2) return;
    const spec = ORB_SPECS[p.element];
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < p.trail.length; i++) {
      const a = p.trail[i - 1];
      const b = p.trail[i];
      const frac = i / p.trail.length;
      ctx.strokeStyle = p.feverShot ? '#facc15' : spec.color;
      ctx.globalAlpha = frac * 0.55;
      ctx.lineWidth = Math.max(2, frac * p.radius * 1.15);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawOrbVisual(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    element: OrbElement,
    time: number,
    fever: boolean,
    magnetActive: boolean
  ): void {
    ctx.save();
    ctx.translate(x, y);

    if (element === 'fire') {
      const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.9);
      aura.addColorStop(0, 'rgba(255, 196, 61, 0.55)');
      aura.addColorStop(0.55, 'rgba(255, 107, 26, 0.28)');
      aura.addColorStop(1, 'rgba(255, 107, 26, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      const core = ctx.createRadialGradient(-4, -4, 2, 0, 0, r);
      core.addColorStop(0, '#fffbeb');
      core.addColorStop(0.45, '#fbbf24');
      core.addColorStop(0.82, '#f97316');
      core.addColorStop(1, '#b91c1c');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (element === 'ice') {
      const aura = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.75);
      aura.addColorStop(0, 'rgba(186, 230, 253, 0.5)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      const core = ctx.createRadialGradient(-4, -4, 2, 0, 0, r);
      core.addColorStop(0, '#f0f9ff');
      core.addColorStop(0.5, '#7dd3fc');
      core.addColorStop(1, '#0284c7');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Crystal snowflake cross inside
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.8;
      ctx.rotate(time * 1.6);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -r * 0.55, Math.sin(a) * -r * 0.55);
        ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
        ctx.stroke();
      }
    } else {
      // Magnet orb
      const auraR = magnetActive ? r * 3.4 : r * 1.85;
      const aura = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, auraR);
      aura.addColorStop(0, magnetActive ? 'rgba(34, 211, 238, 0.55)' : 'rgba(192, 132, 252, 0.45)');
      aura.addColorStop(0.6, 'rgba(168, 85, 247, 0.22)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      const core = ctx.createRadialGradient(-3, -3, 2, 0, 0, r);
      core.addColorStop(0, '#e0f2fe');
      core.addColorStop(0.45, '#a855f7');
      core.addColorStop(1, '#4c1d95');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating magnetic dipole ring
      ctx.rotate(time * (magnetActive ? 10 : 3.2));
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, -0.8, 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, Math.PI - 0.8, Math.PI + 0.8);
      ctx.stroke();
    }

    if (fever) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    for (const sw of snap.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(1, sw.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    for (const pt of snap.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;

      if (pt.shape === 'smoke' || pt.shape === 'ember') {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.shape === 'frost') {
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.65, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-pt.size * 0.5, -pt.size * 0.35, pt.size, pt.size * 0.7);
      }
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    for (const c of snap.callouts) {
      const progress = c.age / c.maxAge;
      const alpha = progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const fontSize = Math.round(20 * c.scale);
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 11, 19, 0.88)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);

      if (c.subtext) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.strokeText(c.subtext, c.x, c.y + fontSize * 0.78);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.subtext, c.x, c.y + fontSize * 0.78);
      }
      ctx.restore();
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, snap: ElementRenderSnapshot): void {
    if (snap.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = snap.flashAlpha;
      ctx.fillStyle = snap.flashColor;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    if (snap.feverActive) {
      ctx.save();
      const pulse = 0.55 + Math.sin(snap.time * 12) * 0.25;
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);
      ctx.restore();
    }
  }
}
