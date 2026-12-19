import {
  BALL_GROWTH_TIERS,
  BumperAccent,
  BumperRuntime,
  CEIL_Y,
  FLOOR_Y,
  LEFT_X,
  RIGHT_X,
  StackPieceRuntime,
  SteelWallRuntime,
  VAULT_H,
  VAULT_W,
  VAULT_WALL,
  VaultBallRuntime,
  VaultRenderSnapshot,
} from './types';

const BUMPER_COLORS: Record<BumperAccent, { main: string; glow: string; dark: string }> = {
  cyan: { main: '#00f0ff', glow: 'rgba(0, 240, 255, 0.55)', dark: '#083344' },
  amber: { main: '#ffb020', glow: 'rgba(255, 176, 32, 0.55)', dark: '#451a03' },
  magenta: { main: '#f43f8e', glow: 'rgba(244, 63, 142, 0.55)', dark: '#4c0519' },
  emerald: { main: '#10e898', glow: 'rgba(16, 232, 152, 0.55)', dark: '#022c22' },
};

export interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export class VaultRenderer2D {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private transform: ViewportTransform = { scale: 1, offsetX: 0, offsetY: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit 1280x720 vault cleanly inside viewport with breathing room for HUD
    const padX = 16;
    const padTop = 76;
    const padBottom = 84;
    const availW = Math.max(200, w - padX * 2);
    const availH = Math.max(200, h - padTop - padBottom);
    const scale = Math.min(availW / VAULT_W, availH / VAULT_H);
    const offsetX = (w - VAULT_W * scale) * 0.5;
    const offsetY = padTop + (availH - VAULT_H * scale) * 0.5;
    this.transform = { scale, offsetX, offsetY };
  }

  public clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    return {
      x: (lx - this.transform.offsetX) / this.transform.scale,
      y: (ly - this.transform.offsetY) / this.transform.scale,
    };
  }

  public render(snap: VaultRenderSnapshot): void {
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = this.canvas.width / dpr;
    const cssH = this.canvas.height / dpr;

    // Outer obsidian studio surround
    ctx.fillStyle = '#060912';
    ctx.fillRect(0, 0, cssW, cssH);

    // Apply responsive vault transform + subtle impact shake
    const shake = snap.screenShake * 11;
    const sx = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.1 ? (Math.random() - 0.5) * shake : 0;

    ctx.save();
    ctx.translate(this.transform.offsetX + sx, this.transform.offsetY + sy);
    ctx.scale(this.transform.scale, this.transform.scale);

    // 1. Vault Chamber Interior Background
    this.drawVaultChamber(ctx, snap);

    // 2. Trajectory Preview (when aiming)
    if (snap.trajectory) {
      this.drawTrajectoryPreview(ctx, snap);
    }

    // 3. Steel Walls & Angled Rubber Bumpers
    for (const sw of snap.steelWalls) {
      this.drawSteelWall(ctx, sw);
    }
    for (const bmp of snap.bumpers) {
      this.drawBumper(ctx, bmp);
    }

    // 4. Destructible Glass, Crystal & Vault Targets
    for (const piece of snap.pieces) {
      if (!piece.destroyed) {
        this.drawStackPiece(ctx, piece, snap.time);
      }
    }

    // 5. Launcher Turret
    this.drawLauncher(ctx, snap);

    // 6. Active Bouncing / Wrecking Ball & Luminous Trail
    if (snap.ball && snap.ball.active) {
      this.drawBall(ctx, snap.ball, snap.time);
    }

    // 7. Shockwaves, Glass Shards & Impact Callouts
    this.drawShockwaves(ctx, snap);
    this.drawShards(ctx, snap);
    this.drawCallouts(ctx, snap);

    ctx.restore();
  }

  private drawVaultChamber(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    // Deep recessed obsidian vault interior
    const bgGrad = ctx.createRadialGradient(
      VAULT_W * 0.54,
      VAULT_H * 0.48,
      60,
      VAULT_W * 0.5,
      VAULT_H * 0.5,
      VAULT_W * 0.72
    );
    bgGrad.addColorStop(0, '#10182b');
    bgGrad.addColorStop(0.55, '#0b101d');
    bgGrad.addColorStop(1, '#070a13');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, VAULT_W, VAULT_H);

    // Architectural vault steel door silhouette in background
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(VAULT_W * 0.42, VAULT_H * 0.5, 215, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(VAULT_W * 0.42, VAULT_H * 0.5, 165, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + snap.time * 0.04;
      ctx.beginPath();
      ctx.moveTo(VAULT_W * 0.42 + Math.cos(a) * 165, VAULT_H * 0.5 + Math.sin(a) * 165);
      ctx.lineTo(VAULT_W * 0.42 + Math.cos(a) * 215, VAULT_H * 0.5 + Math.sin(a) * 215);
      ctx.stroke();
    }

    // Subtle blueprint technical grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    for (let x = LEFT_X; x <= RIGHT_X; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, CEIL_Y);
      ctx.lineTo(x, FLOOR_Y);
      ctx.stroke();
    }
    for (let y = CEIL_Y; y <= FLOOR_Y; y += 64) {
      ctx.beginPath();
      ctx.moveTo(LEFT_X, y);
      ctx.lineTo(RIGHT_X, y);
      ctx.stroke();
    }
    ctx.restore();

    // Heavy riveted outer steel vault frame
    const frameGrad = ctx.createLinearGradient(0, 0, 0, VAULT_H);
    frameGrad.addColorStop(0, '#1e293b');
    frameGrad.addColorStop(0.5, '#131b2c');
    frameGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = frameGrad;
    // Top, bottom, left, right frame rails
    ctx.fillRect(0, 0, VAULT_W, VAULT_WALL);
    ctx.fillRect(0, FLOOR_Y, VAULT_W, VAULT_WALL);
    ctx.fillRect(0, 0, VAULT_WALL, VAULT_H);
    ctx.fillRect(RIGHT_X, 0, VAULT_WALL, VAULT_H);

    // Crisp inner cyan chamber trim line
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(LEFT_X, CEIL_Y, RIGHT_X - LEFT_X, FLOOR_Y - CEIL_Y);

    // Rivets along outer steel vault border
    ctx.fillStyle = '#475569';
    for (let x = 44; x < VAULT_W - 24; x += 68) {
      ctx.beginPath();
      ctx.arc(x, 14, 3.2, 0, Math.PI * 2);
      ctx.arc(x, VAULT_H - 14, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let y = 52; y < VAULT_H - 28; y += 68) {
      ctx.beginPath();
      ctx.arc(14, y, 3.2, 0, Math.PI * 2);
      ctx.arc(VAULT_W - 14, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawTrajectoryPreview(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    const preview = snap.trajectory;
    if (!preview || preview.points.length < 2) return;

    ctx.save();
    // Dotted trajectory segments colored by predicted growth tier!
    for (let i = 0; i < preview.points.length; i++) {
      const pt = preview.points[i];
      const spec = BALL_GROWTH_TIERS[Math.min(3, pt.tier)];
      const alpha = Math.max(0.18, 0.85 - (i / preview.points.length) * 0.58);
      ctx.fillStyle = spec.glowColor;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.tier >= 3 ? 5.2 : 3.2 + pt.tier * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw predicted expansion preview rings at each bounce point!
    for (const b of preview.bounces) {
      const spec = BALL_GROWTH_TIERS[Math.min(3, b.tier)];
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = spec.glowColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny clean tier multiplier label right beside predicted bounce expansion
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = spec.glowColor;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.tier >= 3 ? '8×' : `${spec.mass}×`, b.x, b.y + 4);
    }
    ctx.restore();
  }

  private drawSteelWall(ctx: CanvasRenderingContext2D, sw: SteelWallRuntime): void {
    ctx.save();
    ctx.translate(sw.x, sw.y);
    ctx.rotate(sw.angle);

    const hw = sw.w * 0.5;
    const hh = sw.h * 0.5;

    // Brushed steel body
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.5, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(-hw, -hh, sw.w, sw.h);

    // Metallic bevel border
    ctx.strokeStyle = sw.hitFlash > 0 ? '#fef08a' : '#64748b';
    ctx.lineWidth = sw.hitFlash > 0 ? 3 : 2;
    ctx.strokeRect(-hw + 1, -hh + 1, sw.w - 2, sw.h - 2);

    // Subtle steel plate rivets
    ctx.fillStyle = '#94a3b8';
    const step = 48;
    if (sw.h >= sw.w) {
      for (let y = -hh + 18; y <= hh - 16; y += step) {
        ctx.beginPath();
        ctx.arc(0, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (let x = -hw + 18; x <= hw - 16; x += step) {
        ctx.beginPath();
        ctx.arc(x, 0, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Impact glow flash
    if (sw.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 220, 120, ${sw.hitFlash * 1.6})`;
      ctx.fillRect(-hw, -hh, sw.w, sw.h);
    }

    ctx.restore();
  }

  private drawBumper(ctx: CanvasRenderingContext2D, bmp: BumperRuntime): void {
    const pal = BUMPER_COLORS[bmp.accent];
    ctx.save();
    ctx.translate(bmp.x, bmp.y);
    ctx.rotate(bmp.angle);

    const hl = bmp.length * 0.5;
    const ht = bmp.thickness * 0.5;

    // Soft kinetic glow halo
    ctx.shadowColor = pal.main;
    ctx.shadowBlur = bmp.hitFlash > 0 ? 28 : 14;

    // Dark steel bumper cradle
    ctx.fillStyle = pal.dark;
    ctx.beginPath();
    ctx.roundRect(-hl, -ht, bmp.length, bmp.thickness, ht);
    ctx.fill();

    // High-energy rubber rebound strip
    ctx.fillStyle = bmp.hitFlash > 0 ? '#ffffff' : pal.main;
    ctx.beginPath();
    ctx.roundRect(-hl + 4, -ht + 4, bmp.length - 8, bmp.thickness - 8, ht * 0.65);
    ctx.fill();

    ctx.shadowBlur = 0;

    // Gloss specular line along bumper center
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.fillRect(-hl + 14, -2, bmp.length - 28, 3);

    // Turbo speed-boost chevrons for high-boost bumpers (>= 1.2)
    if (bmp.boost >= 1.2) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const chevOffsets = [-hl * 0.52, 0, hl * 0.52];
      for (const cx of chevOffsets) {
        ctx.beginPath();
        ctx.moveTo(cx - 5, -4.5);
        ctx.lineTo(cx, 0);
        ctx.lineTo(cx - 5, 4.5);
        ctx.moveTo(cx + 1, -4.5);
        ctx.lineTo(cx + 6, 0);
        ctx.lineTo(cx + 1, 4.5);
        ctx.stroke();
      }
    }

    // Mounting end caps
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    for (const ex of [-hl + 8, hl - 8]) {
      ctx.beginPath();
      ctx.arc(ex, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawStackPiece(ctx: CanvasRenderingContext2D, p: StackPieceRuntime, time: number): void {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    const hw = p.w * 0.5;
    const hh = p.h * 0.5;

    if (p.kind === 'target') {
      // Radiant Vault Target Gem/Core
      const pulse = 0.88 + 0.12 * Math.sin(time * 5.2 + p.id);
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 16 * pulse;

      // Outer golden-rose octagon housing
      const r = Math.min(hw, hh);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.5, '#f59e0b');
      grad.addColorStop(1, '#e11d48');
      ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : grad;
      ctx.fill();

      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner target reticle ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Glass or Reinforced Crystal Block
    const isCrystal = p.kind === 'crystal';
    const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    if (isCrystal) {
      grad.addColorStop(0, 'rgba(192, 132, 252, 0.72)');
      grad.addColorStop(0.5, 'rgba(124, 58, 237, 0.56)');
      grad.addColorStop(1, 'rgba(76, 29, 149, 0.78)');
    } else {
      grad.addColorStop(0, 'rgba(125, 211, 252, 0.58)');
      grad.addColorStop(0.5, 'rgba(14, 165, 233, 0.36)');
      grad.addColorStop(1, 'rgba(8, 145, 178, 0.62)');
    }

    ctx.fillStyle = p.hitFlash > 0 ? 'rgba(255, 255, 255, 0.85)' : grad;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, p.w, p.h, 3);
    ctx.fill();

    // Crisp crystalline rim
    ctx.strokeStyle = isCrystal ? 'rgba(233, 213, 255, 0.85)' : 'rgba(186, 230, 253, 0.82)';
    ctx.lineWidth = isCrystal ? 2.4 : 1.7;
    ctx.stroke();

    // Specular glass sheen diagonal highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-hw + 4, -hh + Math.min(p.h - 4, 16));
    ctx.lineTo(-hw + Math.min(p.w - 4, 16), -hh + 4);
    ctx.stroke();

    // Reinforced Crystal 4×+ mass-gate emblem
    if (isCrystal) {
      ctx.save();
      // Rotate badge along long axis for tall pillars so "4×+" stays legible
      if (p.h > p.w * 1.45) {
        ctx.rotate(-Math.PI * 0.5);
      }
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.roundRect(-14, -7.5, 28, 15, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(233, 213, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f3e8ff';
      ctx.font = '800 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('4×+', 0, 0.5);
      ctx.restore();
    }

    // Dynamic fracture cracks as HP drops
    const damageRatio = 1 - p.hp / p.maxHp;
    if (damageRatio > 0.16) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.45, -hh * 0.2);
      ctx.lineTo(0, 0);
      ctx.lineTo(hw * 0.5, hh * 0.35);
      if (damageRatio > 0.5) {
        ctx.moveTo(0, 0);
        ctx.lineTo(hw * 0.35, -hh * 0.5);
        ctx.moveTo(0, 0);
        ctx.lineTo(-hw * 0.3, hh * 0.55);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawLauncher(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    const { x, y } = snap.launcher;
    ctx.save();
    ctx.translate(x, y);

    // Base pedestal mount
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating cannon cradle
    ctx.rotate(snap.aimAngle);
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -11, 44, 22, 6);
    ctx.fill();
    ctx.stroke();

    // Power energy core inside barrel
    const barW = Math.max(6, 28 * snap.aimPower);
    ctx.fillStyle = snap.isAimingDrag ? '#00f0ff' : '#38bdf8';
    ctx.fillRect(-4, -4, barW, 8);

    // Waiting 1x marble inside muzzle when aiming
    if (snap.phase === 'aiming') {
      const t0 = BALL_GROWTH_TIERS[0];
      ctx.shadowColor = t0.glowColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = t0.coreColor;
      ctx.beginPath();
      ctx.arc(28, 0, t0.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, ball: VaultBallRuntime, time: number): void {
    const spec = BALL_GROWTH_TIERS[Math.min(3, ball.growthTier)];

    // Luminous tapered kinetic trail
    if (ball.trail.length > 1) {
      for (let i = 1; i < ball.trail.length; i++) {
        const a = ball.trail[i - 1];
        const b = ball.trail[i];
        const frac = i / ball.trail.length;
        const tSpec = BALL_GROWTH_TIERS[Math.min(3, b.tier)];
        ctx.strokeStyle = tSpec.glowColor;
        ctx.globalAlpha = frac * 0.42;
        ctx.lineWidth = Math.max(3, b.r * 1.15 * frac);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(ball.x, ball.y);

    const r = ball.visualRadius;

    // Wrecking Ball outer aura rings!
    if (ball.growthTier >= 2) {
      ctx.save();
      ctx.rotate(time * (ball.growthTier >= 3 ? 5.2 : 3.2));
      ctx.strokeStyle = spec.ringColor;
      ctx.lineWidth = ball.growthTier >= 3 ? 3.2 : 2.2;
      ctx.setLineDash(ball.growthTier >= 3 ? [16, 10] : [10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Growth flash pulse halo
    if (ball.growthFlash > 0.02) {
      ctx.strokeStyle = spec.glowColor;
      ctx.globalAlpha = ball.growthFlash * 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + (1 - ball.growthFlash) * 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Ball Sphere Gradient
    ctx.shadowColor = spec.glowColor;
    ctx.shadowBlur = ball.growthTier >= 3 ? 28 : 14 + ball.growthTier * 4;

    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.1, 0, 0, r);
    grad.addColorStop(0, spec.coreColor);
    grad.addColorStop(0.55, spec.glowColor);
    grad.addColorStop(1, ball.growthTier >= 3 ? '#1e293b' : '#0f172a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Rotating kinetic equatorial band so mass & spin read visually
    ctx.save();
    ctx.rotate(ball.spin);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = ball.growthTier >= 3 ? 3 : 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.72, 0);
    ctx.lineTo(r * 0.72, 0);
    ctx.stroke();
    ctx.restore();

    // Crisp center multiplier badge inside enlarged balls (2x, 4x, 8x!)
    if (ball.growthTier >= 1) {
      ctx.fillStyle = '#070910';
      ctx.font = `900 ${Math.round(r * 0.56)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${spec.mass}×`, 0, 1);
    }

    ctx.restore();
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    ctx.save();
    for (const s of snap.shockwaves) {
      const alpha = Math.max(0, 1 - s.age / s.maxAge);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = s.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShards(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    for (const p of snap.shards) {
      const alpha = Math.max(0, 1 - p.age / p.maxAge);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;

      if (p.kind === 'glass') {
        // Sharp crystalline triangular glass shard
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.75, p.size * 0.65);
        ctx.lineTo(-p.size * 0.65, p.size * 0.4);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, snap: VaultRenderSnapshot): void {
    ctx.save();
    for (const c of snap.callouts) {
      const t = c.age / c.maxAge;
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.55) / 0.45);
      const sc = c.scale * (t < 0.14 ? 0.8 + (t / 0.14) * 0.25 : 1.0);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(sc, sc);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 10;

      ctx.fillStyle = c.color;
      ctx.font = '900 22px "Outfit", system-ui, sans-serif';
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText(c.subtext, 0, 18);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
