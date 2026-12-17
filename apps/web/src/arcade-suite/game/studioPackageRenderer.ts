import type {
  StudioBackdropParticleLayer,
  StudioBackdropWashLayer,
  StudioHeroState,
  StudioSceneIR,
  StudioSimulationSnapshot,
  StudioWorldBackdrop,
  StudioWorldLandmark,
  StudioWorldSpec,
} from '@crickiq/game-engine';
import {
  getPlatformVisualSettings,
  subscribePlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export class StudioPackageRenderer {
  private spriteImg: HTMLImageElement | null = null;
  private spriteLoaded = false;
  private spriteUrl = '';
  private enemyImg: HTMLImageElement | null = null;
  private enemyLoaded = false;
  private enemyUrl = '';
  private collectibleImg: HTMLImageElement | null = null;
  private collectibleLoaded = false;
  private collectibleUrl = '';
  private visualSettings: PlatformVisualSettings = getPlatformVisualSettings();
  private unsubscribeVisual: (() => void) | null = null;
  private popups: FloatingPopup[] = [];
  private particles: SparkParticle[] = [];
  private lastSeenTick = -1;

  constructor(spriteUrl?: string, enemyUrl?: string, collectibleUrl?: string) {
    if (spriteUrl) this.setSpriteUrl(spriteUrl);
    if (enemyUrl) this.setEnemySpriteUrl(enemyUrl);
    if (collectibleUrl) this.setCollectibleSpriteUrl(collectibleUrl);
    this.unsubscribeVisual = subscribePlatformVisualSettings((next) => {
      this.visualSettings = next;
    });
  }

  private loadSheet(url: string, onLoad: (img: HTMLImageElement) => void): void {
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => onLoad(img);
    img.src = url;
  }

  public setSpriteUrl(url: string): void {
    if (!url || url === this.spriteUrl) return;
    this.spriteUrl = url;
    this.spriteLoaded = false;
    this.loadSheet(url, (img) => {
      this.spriteImg = img;
      this.spriteLoaded = true;
    });
  }

  public setEnemySpriteUrl(url: string): void {
    if (!url || url === this.enemyUrl) return;
    this.enemyUrl = url;
    this.enemyLoaded = false;
    this.loadSheet(url, (img) => {
      this.enemyImg = img;
      this.enemyLoaded = true;
    });
  }

  public setCollectibleSpriteUrl(url: string): void {
    if (!url || url === this.collectibleUrl) return;
    this.collectibleUrl = url;
    this.collectibleLoaded = false;
    this.loadSheet(url, (img) => {
      this.collectibleImg = img;
      this.collectibleLoaded = true;
    });
  }

  public dispose(): void {
    this.unsubscribeVisual?.();
    this.unsubscribeVisual = null;
    this.popups = [];
    this.particles = [];
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + (i % 2) * 0.2;
      const spd = 65 + (i % 4) * 38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 40,
        radius: 2.5 + (i % 3),
        color,
        life: 0.48,
        maxLife: 0.48,
      });
    }
  }

  private drawWashLayer(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    wash: StudioBackdropWashLayer,
    idx: number,
    elapsedSec: number,
    exposure: number,
    glow: number
  ): void {
    if (wash.visible === false) return;
    const drift = elapsedSec * wash.driftSpeed * 0.35;
    const alpha = Math.min(0.95, wash.intensity * (0.65 + glow * 0.35) * (0.8 + exposure * 0.25));
    ctx.save();
    ctx.globalAlpha = alpha;

    if (wash.kind === 'nebula' || wash.kind === 'clouds') {
      for (let blob = 0; blob < 3; blob++) {
        const cx =
          vw * (0.22 + blob * 0.28) + Math.sin(drift + blob * 2.1 + idx) * vw * 0.08;
        const cy =
          vh * (0.24 + (blob % 2) * 0.32) + Math.cos(drift * 0.8 + blob * 1.7) * vh * 0.06;
        const r = Math.max(vw, vh) * 0.34 * wash.scale;
        const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
        g.addColorStop(0, blob % 2 === 0 ? wash.color : wash.secondaryColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wash.kind === 'galaxy_swirl') {
      const gx = vw * 0.52 + Math.sin(drift * 0.7) * vw * 0.06;
      const gy = vh * 0.36 + Math.cos(drift * 0.6) * vh * 0.04;
      ctx.translate(gx, gy);
      ctx.rotate(-0.42 + drift * 0.08);
      ctx.scale(1.65 * wash.scale, 0.55 * wash.scale);
      const r = Math.max(vw, vh) * 0.38;
      const g = ctx.createRadialGradient(0, 0, r * 0.04, 0, 0, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, wash.color);
      g.addColorStop(0.65, wash.secondaryColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (wash.kind === 'aurora') {
      for (let band = 0; band < 2; band++) {
        const baseY = vh * (0.18 + band * 0.14);
        const g = ctx.createLinearGradient(0, baseY - 50, 0, baseY + 75);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.45, band === 0 ? wash.color : wash.secondaryColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, baseY - 30);
        for (let x = 0; x <= vw; x += 24) {
          const wave = Math.sin(x * 0.015 + drift * 2 + band * 1.4) * 26 * wash.scale;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(vw, baseY + 85);
        ctx.lineTo(0, baseY + 85);
        ctx.closePath();
        ctx.fill();
      }
    } else if (wash.kind === 'light_rays') {
      for (let ray = 0; ray < 3; ray++) {
        const topX = vw * (0.18 + ray * 0.32) + Math.sin(drift + ray) * 18;
        const beamW = 34 * wash.scale;
        const g = ctx.createLinearGradient(topX, 0, topX + 90, vh * 0.88);
        g.addColorStop(0, ray % 2 === 0 ? wash.color : wash.secondaryColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(topX - beamW * 0.4, 0);
        ctx.lineTo(topX + beamW * 0.6, 0);
        ctx.lineTo(topX + beamW * 2.3, vh * 0.9);
        ctx.lineTo(topX - beamW * 0.2, vh * 0.9);
        ctx.closePath();
        ctx.fill();
      }
    } else if (wash.kind === 'fog_band') {
      const g = ctx.createLinearGradient(0, vh * 0.45, 0, vh);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.65, wash.color);
      g.addColorStop(1, wash.secondaryColor);
      ctx.fillStyle = g;
      ctx.fillRect(0, vh * 0.45, vw, vh * 0.55);
    }

    ctx.restore();
  }

  private drawLandmarkLayer(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    scene: StudioSceneIR,
    lm: StudioWorldLandmark,
    elapsedSec: number
  ): void {
    if (lm.visible === false) return;
    const hxOff = ((-scene.camera.x * lm.parallax) % Math.max(1, vw) + vw) % vw;
    ctx.save();
    ctx.globalAlpha = lm.opacity;

    if (lm.kind === 'planet_rings') {
      const px = vw * 0.78;
      const py = vh * 0.22;
      const pr = Math.min(vw, vh) * 0.14 * lm.scale;
      const g = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, lm.color);
      g.addColorStop(1, lm.accentColor ?? 'rgba(15, 23, 42, 0.25)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = lm.accentColor ?? lm.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.85, pr * 0.42, -0.32, 0, Math.PI * 2);
      ctx.stroke();
    } else if (lm.kind === 'floating_islands') {
      const anchors = [
        { rx: 0.2, ry: 0.36, w: 86 * lm.scale },
        { rx: 0.74, ry: 0.28, w: 108 * lm.scale },
        { rx: 0.48, ry: 0.5, w: 72 * lm.scale },
      ];
      anchors.forEach((a, idx) => {
        const ix = ((vw * a.rx - hxOff * 0.4 + vw) % (vw + 80)) - 40;
        const iy = vh * a.ry + Math.sin(elapsedSec * 1.1 + idx * 2) * 5;
        // Craggy underside cone
        ctx.fillStyle = lm.color;
        ctx.beginPath();
        ctx.moveTo(ix - a.w * 0.48, iy);
        ctx.lineTo(ix + a.w * 0.48, iy);
        ctx.lineTo(ix + a.w * 0.12, iy + a.w * 0.52);
        ctx.lineTo(ix - a.w * 0.18, iy + a.w * 0.44);
        ctx.closePath();
        ctx.fill();
        // Lush moss / luminous crown cap
        ctx.fillStyle = lm.accentColor ?? '#34D399';
        this.roundRect(ctx, ix - a.w * 0.52, iy - 10, a.w * 1.04, 14, 7);
        ctx.fill();
      });
    } else if (lm.kind === 'waterfalls') {
      const fallCols = [0.24, 0.74];
      fallCols.forEach((rx, idx) => {
        const fx = vw * rx - ((hxOff * 0.4) % 40);
        const topY = vh * (0.36 - idx * 0.06);
        const g = ctx.createLinearGradient(fx, topY, fx, vh);
        g.addColorStop(0, lm.accentColor ?? '#FFFFFF');
        g.addColorStop(0.5, lm.color);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        const bw = 18 * lm.scale;
        ctx.fillRect(fx - bw / 2, topY, bw, vh - topY);
        // Animated foam streaks
        ctx.fillStyle = '#FFFFFF';
        for (let s = 0; s < 4; s++) {
          const sy = topY + (((elapsedSec * 90 + s * 42) % Math.max(40, vh - topY)));
          ctx.fillRect(fx - bw * 0.28 + s * 3, sy, 2, 14);
        }
      });
    } else if (lm.kind === 'clouds_bank') {
      ctx.fillStyle = lm.color;
      for (let i = 0; i < 6; i++) {
        const cx = ((vw * (0.1 + i * 0.19) + elapsedSec * 10 - hxOff * 0.25) % (vw + 90)) - 45;
        const cy = vh * (0.24 + (i % 2) * 0.12);
        const r = (24 + (i % 3) * 10) * lm.scale;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.85, cy + 4, r * 0.75, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.8, cy + 6, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (lm.kind === 'coral_reef') {
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.moveTo(0, vh);
      for (let i = 0; i <= 10; i++) {
        const x = (vw / 10) * i;
        const y = vh - (34 + ((i * 37) % 52) * lm.scale);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(vw, vh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lm.accentColor ?? '#F472B6';
      for (let i = 0; i < 6; i++) {
        const bx = ((vw * (0.12 + i * 0.17) - hxOff * 0.5 + vw) % vw);
        const by = vh - 26;
        ctx.beginPath();
        ctx.ellipse(bx, by - 16 * lm.scale, 7 * lm.scale, 24 * lm.scale, Math.sin(elapsedSec * 1.4 + i) * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (lm.kind === 'volcano_peaks') {
      ctx.fillStyle = lm.color;
      for (let p = 0; p < 3; p++) {
        const px = vw * (0.18 + p * 0.34);
        const baseW = 140 * lm.scale;
        const peakH = (90 + (p % 2) * 35) * lm.scale;
        ctx.beginPath();
        ctx.moveTo(px - baseW / 2, vh);
        ctx.lineTo(px - 18, vh - peakH);
        ctx.lineTo(px + 18, vh - peakH);
        ctx.lineTo(px + baseW / 2, vh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = lm.accentColor ?? '#F97316';
        ctx.fillRect(px - 14, vh - peakH - 2, 28, 6);
        ctx.fillStyle = lm.color;
      }
    } else if (lm.kind === 'pyramids') {
      for (let i = 0; i < 3; i++) {
        const px = vw * (0.2 + i * 0.31) - hxOff * 0.15;
        const halfW = (62 + (i % 2) * 24) * lm.scale;
        const peakH = (86 + (i % 2) * 34) * lm.scale;
        ctx.fillStyle = lm.color;
        ctx.beginPath();
        ctx.moveTo(px - halfW, vh);
        ctx.lineTo(px, vh - peakH);
        ctx.lineTo(px + halfW, vh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = lm.accentColor ?? '#FBBF24';
        ctx.beginPath();
        ctx.moveTo(px, vh - peakH);
        ctx.lineTo(px + halfW, vh);
        ctx.lineTo(px + halfW * 0.1, vh);
        ctx.closePath();
        ctx.fill();
      }
    } else if (lm.kind === 'city_skyline') {
      ctx.fillStyle = lm.color;
      const count = 14;
      const bw = vw / count;
      for (let i = 0; i < count + 2; i++) {
        const x = ((i * bw - hxOff + vw * 2) % (vw + bw)) - bw;
        const bh = (38 + ((i * 53) % 72)) * lm.scale;
        ctx.fillRect(x, vh - bh, bw - 2, bh);
        if (lm.accentColor && i % 2 === 0) {
          ctx.fillStyle = lm.accentColor;
          ctx.fillRect(x + 4, vh - bh + 6, Math.max(3, bw - 10), 2);
          ctx.fillStyle = lm.color;
        }
      }
    } else if (lm.kind === 'mountains') {
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.moveTo(0, vh);
      for (let i = 0; i <= 8; i++) {
        const mx = (vw / 8) * i;
        const my = vh - ((i % 2 === 0 ? 44 : 88 + ((i * 19) % 36)) * lm.scale);
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(vw, vh);
      ctx.closePath();
      ctx.fill();
    } else if (lm.kind === 'forest') {
      ctx.fillStyle = lm.color;
      const count = 16;
      const step = vw / count;
      for (let i = 0; i <= count; i++) {
        const cx = i * step;
        const peak = vh - ((52 + ((i * 29) % 38)) * lm.scale);
        ctx.beginPath();
        ctx.moveTo(cx - step * 0.75, vh);
        ctx.lineTo(cx, peak);
        ctx.lineTo(cx + step * 0.75, vh);
        ctx.closePath();
        ctx.fill();
      }
    } else if (lm.kind === 'grid_floor') {
      ctx.strokeStyle = lm.color;
      ctx.lineWidth = 1.2;
      const hy = vh * 0.72;
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(vw * 0.5 + i * 24, hy);
        ctx.lineTo(vw * 0.5 + i * 90, vh);
        ctx.stroke();
      }
      for (let r = 0; r < 5; r++) {
        const ry = hy + (r / 4) * (vh - hy);
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(vw, ry);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawParticleLayer(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    scene: StudioSceneIR,
    layer: StudioBackdropParticleLayer,
    li: number,
    elapsedSec: number,
    exposure: number
  ): void {
    if (layer.visible === false) return;
    const count = Math.max(1, Math.min(140, layer.density));
    const pxShift = -scene.camera.x * layer.parallax;
    const pyShift = -scene.camera.y * layer.parallax;

    ctx.save();
    ctx.fillStyle = layer.color;
    ctx.strokeStyle = layer.color;

    for (let i = 0; i < count; i++) {
      const seedX = (i * 73 + li * 131 + 29) % vw;
      const seedY = (i * 97 + li * 193 + 17) % vh;
      let x = seedX + pxShift;
      let y = seedY + pyShift;
      const t = elapsedSec * layer.speed;

      if (layer.motion === 'fall') {
        y += t * 54;
        x += Math.sin(t * 1.4 + i) * (layer.shape === 'rain' ? 4 : 12);
      } else if (layer.motion === 'rise') {
        y -= t * 44;
        x += Math.sin(t * 1.6 + i) * 10;
      } else if (layer.motion === 'drift') {
        x += t * 38;
        y += Math.sin(t * 1.3 + i) * 8;
      } else if (layer.motion === 'orbit') {
        x += Math.cos(t * 0.9 + i) * 14;
        y += Math.sin(t * 0.9 + i) * 14;
      }

      x = ((x % vw) + vw) % vw;
      y = ((y % vh) + vh) % vh;

      const twinkle =
        layer.motion === 'twinkle'
          ? 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 1.37))
          : 0.55 + 0.35 * ((i % 3) / 2);
      ctx.globalAlpha = Math.min(0.95, twinkle * (0.75 + exposure * 0.25));

      const r = layer.size * (0.65 + (i % 3) * 0.25);
      if (layer.shape === 'rain') {
        ctx.lineWidth = Math.max(1, r * 0.5);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + r * 5.2);
        ctx.stroke();
      } else if (layer.shape === 'spark') {
        ctx.lineWidth = Math.max(1.2, r * 0.55);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - r * 4.5, y - r * 2.2);
        ctx.stroke();
      } else if (layer.shape === 'bubble') {
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
        ctx.stroke();
      } else if (layer.shape === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.4, r * 0.65, t * 0.8 + i, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        if (layer.shape === 'star' && i % 5 === 0) {
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - r * 1.9, y);
          ctx.lineTo(x + r * 1.9, y);
          ctx.moveTo(x, y - r * 1.9);
          ctx.lineTo(x, y + r * 1.9);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  private renderWorldSpec(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    scene: StudioSceneIR,
    world: StudioWorldSpec,
    elapsedSec: number,
    exposure: number,
    glow: number
  ): void {
    const washById = new Map(world.atmosphere.washes.map((w, i) => [w.id, { w, i }]));
    const landmarkById = new Map(world.landmarks.map((l) => [l.id, l]));
    const particleById = new Map(world.particles.map((p, i) => [p.id, { p, i }]));

    const effectiveGlow = glow * world.lighting.glowMultiplier;
    const order = world.layerOrder.length > 0
      ? world.layerOrder
      : [
          ...world.atmosphere.washes.map((w) => w.id),
          ...world.landmarks.map((l) => l.id),
          ...world.particles.map((p) => p.id),
        ];

    for (const id of order) {
      const wash = washById.get(id);
      if (wash) {
        this.drawWashLayer(ctx, vw, vh, wash.w, wash.i, elapsedSec, exposure, effectiveGlow);
        continue;
      }
      const lm = landmarkById.get(id);
      if (lm) {
        this.drawLandmarkLayer(ctx, vw, vh, scene, lm, elapsedSec);
        continue;
      }
      const part = particleById.get(id);
      if (part) {
        this.drawParticleLayer(ctx, vw, vh, scene, part.p, part.i, elapsedSec, exposure);
      }
    }

    // Optional Atmospheric Horizon Fog
    if (world.atmosphere.fogDensity > 0.05) {
      const hy = vh * Math.max(0.42, world.environment.horizonRatio - 0.14);
      const fg = ctx.createLinearGradient(0, hy, 0, vh);
      fg.addColorStop(0, 'rgba(0,0,0,0)');
      fg.addColorStop(1, world.atmosphere.fogColor);
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, world.atmosphere.fogDensity * 0.72);
      ctx.fillStyle = fg;
      ctx.fillRect(0, hy, vw, vh - hy);
      ctx.restore();
    }

    // Optional Environment Ground Surface / Reflective Water Plane
    if (world.environment.groundSurface !== 'none') {
      const gy = vh * Math.min(0.95, Math.max(0.65, world.environment.horizonRatio + 0.08));
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = world.environment.groundColor ?? world.palette.surface;
      ctx.fillRect(0, gy, vw, vh - gy);
      ctx.restore();
    }

    if (world.environment.waterLevel && world.environment.waterLevel > 0.05) {
      const wy = vh * (1 - Math.min(0.45, world.environment.waterLevel * 0.35));
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = world.environment.waterColor ?? '#38BDF8';
      ctx.fillRect(0, wy, vw, vh - wy);
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) {
        const y = wy + 6 + i * 9;
        const x = ((elapsedSec * 24 + i * 70) % (vw - 60)) + 20;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 36, y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderBackdrop(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    scene: StudioSceneIR,
    elapsedSec: number,
    exposure: number,
    glow: number
  ): void {
    if (scene.world) {
      this.renderWorldSpec(ctx, vw, vh, scene, scene.world, elapsedSec, exposure, glow);
      return;
    }
    const backdrop: StudioWorldBackdrop | undefined = scene.backdrop;
    if (!backdrop) return;

    // 2a. Atmosphere & Light Washes (fallback for legacy backdrop-only snapshots)
    for (let idx = 0; idx < backdrop.washes.length; idx++) {
      this.drawWashLayer(ctx, vw, vh, backdrop.washes[idx]!, idx, elapsedSec, exposure, glow);
    }

    // 2b. Distant Horizon Silhouette
    const horizon = backdrop.horizon;
    if (horizon && horizon.kind !== 'none') {
      this.drawLandmarkLayer(
        ctx,
        vw,
        vh,
        scene,
        {
          id: 'legacy-horizon',
          kind: horizon.kind,
          color: horizon.color,
          scale: 1,
          opacity: horizon.opacity,
          parallax: horizon.parallax,
          depthBand: 'far',
          visible: true,
        },
        elapsedSec
      );
    }

    // 2c. Multi-Layer Parallax Particle Systems
    for (let li = 0; li < backdrop.particles.length; li++) {
      this.drawParticleLayer(ctx, vw, vh, scene, backdrop.particles[li]!, li, elapsedSec, exposure);
    }
  }

  private collectEventFx(snapshot: StudioSimulationSnapshot, scene: StudioSceneIR): void {
    if (snapshot.tick === this.lastSeenTick) return;
    const pal = scene.palette;
    const hx = snapshot.hero.x;
    const hy = snapshot.hero.y;

    for (const ev of snapshot.recentEvents) {
      if (ev.tick <= this.lastSeenTick) continue;
      if (ev.type === 'rules.perfect_landing') {
        const combo = Number(ev.payload?.combo ?? 1);
        this.spawnBurst(hx, hy + 18, pal.accent, 10);
        this.popups.push({ x: hx, y: hy - 28, text: `PERFECT! ×${combo}`, color: pal.accent, life: 0.75, maxLife: 0.75 });
      } else if (ev.type === 'actor.claw_save') {
        this.spawnBurst(hx, hy, pal.primary, 8);
        this.popups.push({ x: hx, y: hy - 26, text: 'CLAW SAVE!', color: pal.primary, life: 0.7, maxLife: 0.7 });
      } else if (ev.type === 'actor.side_knockoff') {
        this.spawnBurst(hx, hy, pal.danger, 12);
        this.popups.push({ x: hx, y: hy - 22, text: 'KNOCKED!', color: pal.danger, life: 0.85, maxLife: 0.85 });
      } else if (ev.type === 'rules.fever_activated') {
        this.popups.push({
          x: scene.camera.x + scene.camera.viewportWidth / 2,
          y: hy - 46,
          text: '★ FEVER SHIELD! ★',
          color: '#E879F9',
          life: 0.95,
          maxLife: 0.95,
        });
      } else if (ev.type === 'actor.enemy_stomped') {
        this.spawnBurst(hx, hy + 16, pal.accent, 10);
        this.popups.push({ x: hx, y: hy - 28, text: `STOMP! +${ev.payload?.points ?? 150}`, color: pal.accent, life: 0.7, maxLife: 0.7 });
      } else if (ev.type === 'actor.collectible_picked') {
        this.spawnBurst(hx, hy, '#FDE047', 6);
      } else if (ev.type === 'actor.key_picked') {
        this.spawnBurst(hx, hy, '#FDE047', 12);
        this.popups.push({ x: hx, y: hy - 28, text: 'KEY UNLOCKED!', color: '#FDE047', life: 0.85, maxLife: 0.85 });
      } else if (ev.type === 'world.checkpoint_reached') {
        this.spawnBurst(hx, hy, '#4ADE80', 10);
        this.popups.push({ x: hx, y: hy - 32, text: 'CHECKPOINT!', color: '#4ADE80', life: 0.85, maxLife: 0.85 });
      } else if (ev.type === 'world.goal_reached') {
        this.spawnBurst(hx, hy, '#22D3EE', 16);
        this.popups.push({ x: hx, y: hy - 36, text: 'STAGE CLEAR!', color: '#22D3EE', life: 1.0, maxLife: 1.0 });
      } else if (ev.type === 'puzzle.checkpoint_linked') {
        this.spawnBurst(hx, hy, pal.accent, 8);
        this.popups.push({ x: hx, y: hy - 18, text: `LINKED #${ev.payload?.checkpoint ?? ''}`, color: pal.accent, life: 0.7, maxLife: 0.7 });
      } else if (ev.type === 'puzzle.solved') {
        this.spawnBurst(scene.camera.viewportWidth / 2, scene.camera.viewportHeight / 2, '#FDE047', 18);
        this.popups.push({ x: scene.camera.viewportWidth / 2, y: 74, text: 'SOLVED!', color: '#FDE047', life: 1.0, maxLife: 1.0 });
      }
    }
    this.lastSeenTick = snapshot.tick;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    snapshot: StudioSimulationSnapshot,
    width: number,
    height: number
  ): void {
    const scene = snapshot.scene;
    if (!scene) return;

    const vw = Math.max(1, scene.camera.viewportWidth);
    const vh = Math.max(1, scene.camera.viewportHeight);
    const scale = Math.min(width / vw, height / vh);
    const offsetX = (width - vw * scale) / 2;
    const offsetY = (height - vh * scale) / 2;

    const glow = this.visualSettings.studio.neonGlow;
    const exposure = this.visualSettings.studio.lighting;
    const rim = this.visualSettings.studio.neonRim;
    const pal = scene.palette;

    // 1. Background gradient (supports multi-stop StudioWorldSpec sky + lighting tint)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (scene.world) {
      bgGrad.addColorStop(0, scene.world.environment.skyTop);
      if (scene.world.environment.skyMid) {
        bgGrad.addColorStop(0.52, scene.world.environment.skyMid);
      }
      bgGrad.addColorStop(1, scene.world.environment.skyBottom);
    } else {
      bgGrad.addColorStop(0, pal.bgTop);
      bgGrad.addColorStop(1, pal.bgBottom);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 2. Composable World Backdrop (washes, horizon silhouettes & multi-layer particles)
    this.renderBackdrop(
      ctx,
      vw,
      vh,
      scene,
      snapshot.elapsedSec,
      exposure,
      glow
    );

    if (scene.camera.showTowerRails) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(0, 0, 12, vh);
      ctx.fillRect(vw - 12, 0, 12, vh);
    }

    ctx.save();
    ctx.translate(-scene.camera.x, -scene.camera.y);

    // 3. Collect new particle/popup FX
    this.collectEventFx(snapshot, scene);

    // 4. Universal StudioSceneIR node projection
    for (const node of scene.nodes) {
      switch (node.kind) {
        case 'box': {
          ctx.save();
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = node.color;
            ctx.shadowBlur = (6 + glow * 14) * node.glow;
          }
          if (node.colorBottom) {
            const g = ctx.createLinearGradient(node.x, node.y, node.x, node.y + node.height);
            g.addColorStop(0, node.color);
            g.addColorStop(1, node.colorBottom);
            ctx.fillStyle = g;
          } else {
            ctx.fillStyle = node.color;
          }
          this.roundRect(ctx, node.x, node.y, node.width, node.height, node.radius ?? 4);
          ctx.fill();
          ctx.restore();

          if (node.highlightTop && node.width > 12) {
            ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rim * 0.16})`;
            this.roundRect(ctx, node.x + 4, node.y + 1.5, node.width - 8, 3, 1.5);
            ctx.fill();
          }
          break;
        }

        case 'polyline': {
          if (node.points.length < 2) break;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = node.color;
          ctx.lineWidth = node.width;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = node.color;
            ctx.shadowBlur = (10 + glow * 14) * node.glow;
          }
          ctx.beginPath();
          node.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();

          if (node.innerColor) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = node.innerColor;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = Math.max(2, Math.round(node.width * 0.34));
            ctx.stroke();
          }
          ctx.restore();
          break;
        }

        case 'polygon': {
          if (node.points.length < 3) break;
          ctx.save();
          ctx.fillStyle = node.color;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = node.color;
            ctx.shadowBlur = (6 + glow * 10) * node.glow;
          }
          ctx.beginPath();
          node.points.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          break;
        }

        case 'circle': {
          ctx.save();
          ctx.fillStyle = node.color;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = node.color;
            ctx.shadowBlur = (8 + glow * 12) * node.glow;
          }
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (node.label) {
            ctx.fillStyle = node.labelColor ?? '#070B16';
            ctx.font = `800 ${Math.max(9, Math.round(node.radius * 0.92))}px "DM Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(node.label, node.x, node.y + 1);
          }
          break;
        }

        case 'ring': {
          ctx.save();
          ctx.strokeStyle = node.color;
          ctx.lineWidth = node.lineWidth ?? 3;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = node.color;
            ctx.shadowBlur = (8 + glow * 12) * node.glow;
          }
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }

        case 'text': {
          ctx.save();
          ctx.fillStyle = node.color;
          ctx.font = `700 ${node.fontSize ?? 12}px "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.textAlign = node.align ?? 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(node.text, node.x, node.y);
          ctx.restore();
          break;
        }

        case 'sprite': {
          const img =
            node.sheetRole === 'enemy'
              ? this.enemyLoaded ? this.enemyImg : null
              : node.sheetRole === 'collectible'
                ? this.collectibleLoaded ? this.collectibleImg : null
                : this.spriteLoaded ? this.spriteImg : null;

          ctx.save();
          ctx.translate(node.x, node.y);
          if (node.opacity !== undefined) ctx.globalAlpha = node.opacity;
          if (node.rotationDeg) {
            ctx.rotate((node.rotationDeg * Math.PI) / 180);
          } else if ((node.facing ?? 1) < 0) {
            ctx.scale(-1, 1);
          }

          if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            const cols = 4;
            const rows = 2;
            const cellW = img.naturalWidth / cols;
            const cellH = img.naturalHeight / rows;
            const col = node.frame % cols;
            const row = Math.floor(node.frame / cols);
            ctx.drawImage(
              img,
              col * cellW,
              row * cellH,
              cellW,
              cellH,
              -node.width / 2,
              -node.height / 2 - 2,
              node.width,
              node.height
            );
          } else if (node.sheetRole === 'enemy') {
            ctx.fillStyle = node.fallbackColor ?? pal.danger;
            ctx.beginPath();
            ctx.arc(0, 0, node.width * 0.36, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(-4, -3, 3, 3);
            ctx.fillRect(2, -3, 3, 3);
          } else {
            this.drawFallbackCat(ctx, node.width * 0.72, snapshot.hero.state);
          }
          ctx.restore();
          break;
        }
      }
    }

    // 5. Render transient particles & floating popups
    const dtApprox = 1 / 60;
    this.particles = this.particles.filter((p) => {
      p.life -= dtApprox;
      p.x += p.vx * dtApprox;
      p.y += p.vy * dtApprox;
      p.vy += 280 * dtApprox;
      if (p.life <= 0) return false;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    this.popups = this.popups.filter((pop) => {
      pop.life -= dtApprox;
      pop.y -= 26 * dtApprox;
      if (pop.life <= 0) return false;
      ctx.globalAlpha = Math.min(1, pop.life / pop.maxLife + 0.2);
      ctx.fillStyle = pop.color;
      ctx.font = '800 13px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(pop.text, pop.x, pop.y);
      return true;
    });
    ctx.globalAlpha = 1;

    ctx.restore(); // camera
    ctx.restore(); // viewport
  }

  private drawFallbackCat(ctx: CanvasRenderingContext2D, size: number, state: StudioHeroState): void {
    const r = size * 0.44;
    ctx.fillStyle = state === 'tumble' || state === 'hurt' ? '#FB7185' : '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.3);
    ctx.lineTo(-r * 0.45, -r * 1.15);
    ctx.lineTo(-r * 0.05, -r * 0.6);
    ctx.moveTo(r * 0.75, -r * 0.3);
    ctx.lineTo(r * 0.45, -r * 1.15);
    ctx.lineTo(r * 0.05, -r * 0.6);
    ctx.fill();
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(-r * 0.72, r * 0.25, r * 1.44, 5);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-4.5, -1, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
