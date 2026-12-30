import type {
  StudioAnchorSkin,
  StudioBackdropParticleLayer,
  StudioBackdropWashLayer,
  StudioBoardSkin,
  StudioHeroState,
  StudioOrbiterSkin,
  StudioPlatformSkin,
  StudioSceneIR,
  StudioSimulationSnapshot,
  StudioSlotStyleOverride,
  StudioWorldBackdrop,
  StudioWorldLandmark,
  StudioWorldSpec,
} from '@crickiq/game-engine';

export interface StudioRendererSkinOptions {
  platformSkin?: StudioPlatformSkin;
  platformTextureUrl?: string | null;
  anchorSkin?: StudioAnchorSkin;
  anchorTextureUrl?: string | null;
  orbiterSkin?: StudioOrbiterSkin;
  orbiterTrailColor?: string | null;
  boardSkin?: StudioBoardSkin;
  disableAtmosphere?: boolean;
  slotStyles?: Record<string, StudioSlotStyleOverride>;
}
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
  private backgroundImg: HTMLImageElement | null = null;
  private backgroundLoaded = false;
  private backgroundUrl = '';
  private platformTexImg: HTMLImageElement | null = null;
  private platformTexLoaded = false;
  private platformTexUrl = '';
  private anchorTexImg: HTMLImageElement | null = null;
  private anchorTexLoaded = false;
  private anchorTexUrl = '';
  private skinOpts: StudioRendererSkinOptions = {};
  private objectScales: Record<string, number> = {};
  private visualSettings: PlatformVisualSettings = getPlatformVisualSettings();
  private unsubscribeVisual: (() => void) | null = null;
  private popups: FloatingPopup[] = [];
  private particles: SparkParticle[] = [];
  private lastSeenTick = -1;

  constructor(
    spriteUrl?: string,
    enemyUrl?: string,
    collectibleUrl?: string,
    backgroundUrl?: string,
    objectScales?: Record<string, number>
  ) {
    if (spriteUrl) this.setSpriteUrl(spriteUrl);
    if (enemyUrl) this.setEnemySpriteUrl(enemyUrl);
    if (collectibleUrl) this.setCollectibleSpriteUrl(collectibleUrl);
    if (backgroundUrl) this.setBackgroundImageUrl(backgroundUrl);
    if (objectScales) this.setObjectScales(objectScales);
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

  public setBackgroundImageUrl(url?: string | null): void {
    const clean = (url || '').trim();
    if (!clean) {
      this.backgroundUrl = '';
      this.backgroundImg = null;
      this.backgroundLoaded = false;
      return;
    }
    if (clean === this.backgroundUrl) return;
    this.backgroundUrl = clean;
    this.backgroundLoaded = false;
    this.loadSheet(clean, (img) => {
      if (this.backgroundUrl === clean) {
        this.backgroundImg = img;
        this.backgroundLoaded = true;
      }
    });
  }

  public setObjectScales(scales?: Record<string, number>): void {
    this.objectScales = scales ? { ...scales } : {};
  }

  public setSkinOptions(opts?: StudioRendererSkinOptions): void {
    const next = opts ?? {};
    this.skinOpts = { ...next };

    const platUrl = (next.platformTextureUrl || '').trim();
    if (!platUrl) {
      this.platformTexUrl = '';
      this.platformTexImg = null;
      this.platformTexLoaded = false;
    } else if (platUrl !== this.platformTexUrl) {
      this.platformTexUrl = platUrl;
      this.platformTexLoaded = false;
      this.loadSheet(platUrl, (img) => {
        if (this.platformTexUrl === platUrl) {
          this.platformTexImg = img;
          this.platformTexLoaded = true;
        }
      });
    }

    const ancUrl = (next.anchorTextureUrl || '').trim();
    if (!ancUrl) {
      this.anchorTexUrl = '';
      this.anchorTexImg = null;
      this.anchorTexLoaded = false;
    } else if (ancUrl !== this.anchorTexUrl) {
      this.anchorTexUrl = ancUrl;
      this.anchorTexLoaded = false;
      this.loadSheet(ancUrl, (img) => {
        if (this.anchorTexUrl === ancUrl) {
          this.anchorTexImg = img;
          this.anchorTexLoaded = true;
        }
      });
    }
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
    const vScale = Math.max(0.6, Math.min(1.25, vh / 460));
    const effectiveScale = lm.scale * vScale;
    const hxOff = ((-scene.camera.x * lm.parallax) % Math.max(1, vw) + vw) % vw;
    ctx.save();
    ctx.globalAlpha = lm.opacity;

    if (lm.kind === 'planet_rings') {
      const px = vw * 0.78;
      const py = vh * 0.22;
      const pr = Math.min(vw, vh) * 0.14 * effectiveScale;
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
        { rx: 0.2, ry: 0.36, w: 86 * effectiveScale },
        { rx: 0.74, ry: 0.28, w: 108 * effectiveScale },
        { rx: 0.48, ry: 0.5, w: 72 * effectiveScale },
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
    if (!this.skinOpts.disableAtmosphere && scene.world) {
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

    // Optional creator-uploaded background image (cover-fit + subtle readability scrim)
    if (
      this.backgroundLoaded &&
      this.backgroundImg &&
      this.backgroundImg.naturalWidth > 0 &&
      this.backgroundImg.naturalHeight > 0
    ) {
      const iw = this.backgroundImg.naturalWidth;
      const ih = this.backgroundImg.naturalHeight;
      const cover = Math.max(width / iw, height / ih);
      const dw = iw * cover;
      const dh = ih * cover;
      ctx.save();
      ctx.drawImage(this.backgroundImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
      const scrim = ctx.createLinearGradient(0, 0, 0, height);
      scrim.addColorStop(0, 'rgba(7, 11, 30, 0.25)');
      scrim.addColorStop(1, 'rgba(7, 11, 30, 0.48)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 2. Composable World Backdrop rendered edge-to-edge across the full responsive canvas
    if (!this.skinOpts.disableAtmosphere) {
      this.renderBackdrop(
        ctx,
        width,
        height,
        scene,
        snapshot.elapsedSec,
        exposure,
        glow
      );
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (scene.camera.showTowerRails) {
      const railsStyle = this.skinOpts.slotStyles?.tower_rails ?? this.skinOpts.slotStyles?.perfect_zone;
      if (railsStyle?.visible !== false) {
        const railTint = railsStyle?.accentColor;
        ctx.save();
        if (railTint) {
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = railTint;
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
        }
        ctx.fillRect(0, 0, 12, vh);
        ctx.fillRect(vw - 12, 0, 12, vh);
        if (railTint) {
          ctx.globalAlpha = 0.45;
          ctx.fillRect(11, 0, 1.5, vh);
          ctx.fillRect(vw - 12.5, 0, 1.5, vh);
        }
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(-scene.camera.x, -scene.camera.y);

    // 3. Collect new particle/popup FX
    this.collectEventFx(snapshot, scene);

    // Precompute orbiter heading angle from comet-trail (if present) for directional skins
    let orbiterAngle = -Math.PI / 2;
    const trailNode = scene.nodes.find((n) => n.kind === 'polyline' && n.id === 'comet-trail');
    if (trailNode && trailNode.kind === 'polyline' && trailNode.points.length >= 2) {
      const p1 = trailNode.points[trailNode.points.length - 2]!;
      const p2 = trailNode.points[trailNode.points.length - 1]!;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      if (Math.hypot(dx, dy) > 0.25) {
        orbiterAngle = Math.atan2(dy, dx);
      }
    }

    // 4. Universal StudioSceneIR node projection (driven by slotId + slotStyles)
    for (const node of scene.nodes) {
      const slotStyles = this.skinOpts.slotStyles;
      const directStyle = node.slotId ? slotStyles?.[node.slotId] : undefined;
      const sharedStyle =
        !directStyle && (node.slotId === 'walls' || node.slotId === 'checkpoints')
          ? slotStyles?.trace_path
          : undefined;
      const slotStyle = directStyle ?? sharedStyle;
      if (directStyle?.visible === false) continue;

      switch (node.kind) {
        case 'box': {
          const isPlatformBox =
            (node.id.startsWith('bar-') && !node.id.startsWith('bar-perf-')) ||
            node.id.startsWith('plat-');
          const isBoardCell = node.id.startsWith('cell-');

          if (isPlatformBox && (this.platformTexLoaded || (this.skinOpts.platformSkin && this.skinOpts.platformSkin !== 'default'))) {
            this.drawSkinnedPlatform(
              ctx,
              node.x,
              node.y,
              node.width,
              node.height,
              node.radius ?? 4,
              this.skinOpts.platformSkin ?? 'default',
              rim
            );
            break;
          }

          if (isBoardCell && this.skinOpts.boardSkin && this.skinOpts.boardSkin !== 'default') {
            this.drawSkinnedBoardCell(
              ctx,
              node.x,
              node.y,
              node.width,
              node.height,
              node.radius ?? 6,
              node.color,
              Boolean(node.glow && node.glow > 0.4),
              this.skinOpts.boardSkin
            );
            break;
          }

          const boxFill =
            node.slotId === 'walls' && (directStyle?.color || sharedStyle?.accentColor)
              ? (directStyle?.color || sharedStyle?.accentColor)!
              : node.slotId === 'perfect_zone' && directStyle?.color
                ? directStyle.color
                : node.color;

          ctx.save();
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = boxFill;
            ctx.shadowBlur = (6 + glow * 14) * node.glow;
          }
          if (node.colorBottom && boxFill === node.color) {
            const g = ctx.createLinearGradient(node.x, node.y, node.x, node.y + node.height);
            g.addColorStop(0, boxFill);
            g.addColorStop(1, node.colorBottom);
            ctx.fillStyle = g;
          } else {
            ctx.fillStyle = boxFill;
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
          const strokeColor =
            node.id === 'comet-trail' && this.skinOpts.orbiterTrailColor
              ? this.skinOpts.orbiterTrailColor
              : slotStyle?.color
                ? slotStyle.color
                : node.color;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = node.width;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = strokeColor;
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
          if (node.id.startsWith('anchor-core-')) {
            const anchorScale = Math.max(0.6, Math.min(1.6, this.objectScales.obstacle ?? 1));
            const r = node.radius * anchorScale;
            if (this.anchorTexLoaded || (this.skinOpts.anchorSkin && this.skinOpts.anchorSkin !== 'default')) {
              this.drawSkinnedAnchor(
                ctx,
                node.x,
                node.y,
                r,
                node.color,
                this.skinOpts.anchorSkin ?? 'default',
                snapshot.elapsedSec,
                node.id
              );
              break;
            }
            ctx.save();
            ctx.fillStyle = node.color;
            if (node.glow && glow > 0.05) {
              ctx.shadowColor = node.color;
              ctx.shadowBlur = (8 + glow * 12) * node.glow;
            }
            ctx.beginPath();
            ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            break;
          }

          if (node.id === 'comet-orb') {
            const orbScale = Math.max(0.5, Math.min(1.6, this.objectScales.hero ?? 1));
            const r = node.radius * orbScale;
            this.drawSkinnedOrbiter(
              ctx,
              node.x,
              node.y,
              r,
              orbiterAngle,
              this.skinOpts.orbiterSkin ?? 'default',
              this.skinOpts.orbiterTrailColor ?? pal.primary,
              snapshot.elapsedSec
            );
            break;
          }

          const circleFill =
            node.slotId === 'checkpoints' && (directStyle?.accentColor || sharedStyle?.accentColor)
              ? (directStyle?.accentColor || sharedStyle?.accentColor)!
              : node.color;
          ctx.save();
          ctx.fillStyle = circleFill;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = circleFill;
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
          if (node.slotId === 'goal') {
            const gScale = Math.max(0.6, Math.min(1.5, slotStyle?.scale ?? 1));
            const gColor = slotStyle?.color ?? node.color;
            const gSkin = slotStyle?.skin ?? 'glow_ring';
            this.drawSkinnedGoalBeacon(
              ctx,
              node.x,
              node.y,
              node.radius * gScale,
              gColor,
              gSkin,
              snapshot.elapsedSec,
              glow
            );
            break;
          }
          const ringColor =
            node.id === 'hero-shield' && slotStyles?.hero?.accentColor
              ? slotStyles.hero.accentColor
              : node.color;
          ctx.save();
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = node.lineWidth ?? 3;
          if (node.glow && glow > 0.05) {
            ctx.shadowColor = ringColor;
            ctx.shadowBlur = (8 + glow * 12) * node.glow;
          }
          ctx.beginPath();
          ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          break;
        }

        case 'text': {
          const textVal = node.slotId === 'goal' && slotStyle?.label ? slotStyle.label : node.text;
          const textColor = node.slotId === 'goal' && slotStyle?.color ? slotStyle.color : node.color;
          ctx.save();
          ctx.fillStyle = textColor;
          ctx.font = `700 ${node.fontSize ?? 12}px "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.textAlign = node.align ?? 'center';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(textVal, node.x, node.y);
          ctx.restore();
          break;
        }

        case 'sprite': {
          const roleKey =
            node.sheetRole === 'enemy'
              ? 'enemy'
              : node.sheetRole === 'collectible'
                ? 'collectible'
                : 'hero';
          const visualScale = Math.max(0.5, Math.min(1.6, this.objectScales[roleKey] ?? 1));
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
          if (visualScale !== 1) {
            if (roleKey === 'hero' || roleKey === 'enemy') {
              ctx.translate(0, node.height / 2);
              ctx.scale(visualScale, visualScale);
              ctx.translate(0, -node.height / 2);
            } else {
              ctx.scale(visualScale, visualScale);
            }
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

  private drawSkinnedPlatform(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    skin: StudioPlatformSkin,
    rim: number
  ): void {
    const r = Math.min(radius, h * 0.35, 6);
    ctx.save();
    this.roundRect(ctx, x, y, w, h, r);
    ctx.clip();

    if (this.platformTexLoaded && this.platformTexImg && this.platformTexImg.naturalWidth > 0) {
      const tileH = Math.max(12, h);
      const tileW = Math.max(
        16,
        (this.platformTexImg.naturalWidth / Math.max(1, this.platformTexImg.naturalHeight)) * tileH
      );
      for (let tx = x; tx < x + w; tx += tileW) {
        ctx.drawImage(this.platformTexImg, tx, y, tileW, tileH);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, y, w, 2.5);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x, y + h - 3, w, 3);
      ctx.restore();
      return;
    }

    if (skin === 'mario_brick') {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, '#EA580C');
      grad.addColorStop(0.5, '#C2410C');
      grad.addColorStop(1, '#7C2D12');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Mortar seams (2 staggered rows)
      const midY = y + h * 0.5;
      ctx.fillStyle = '#431407';
      ctx.fillRect(x, midY - 1, w, 2);
      const bw = 20;
      for (let bx = x + bw; bx < x + w; bx += bw) {
        ctx.fillRect(bx - 1, y, 2, h * 0.5);
      }
      for (let bx = x + bw * 0.5; bx < x + w; bx += bw) {
        ctx.fillRect(bx - 1, midY, 2, h * 0.5);
      }
      // Sunlit brick highlights
      ctx.fillStyle = 'rgba(253, 186, 116, 0.55)';
      for (let bx = x + 2; bx < x + w - 4; bx += bw) {
        ctx.fillRect(bx, y + 1.5, Math.min(bw - 4, x + w - bx), 2.5);
      }
      ctx.fillStyle = 'rgba(67, 20, 7, 0.55)';
      ctx.fillRect(x, y + h - 2.5, w, 2.5);
    } else if (skin === 'meadow_grass') {
      const dirt = ctx.createLinearGradient(x, y, x, y + h);
      dirt.addColorStop(0, '#A16207');
      dirt.addColorStop(1, '#713F12');
      ctx.fillStyle = dirt;
      ctx.fillRect(x, y, w, h);
      // Warm stone pebbles in soil
      ctx.fillStyle = 'rgba(66, 32, 6, 0.45)';
      for (let px = x + 8; px < x + w - 6; px += 18) {
        ctx.beginPath();
        ctx.arc(px, y + h * 0.72, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Overhanging lush grass turf cap
      const turfH = Math.max(6, Math.min(10, h * 0.46));
      const turf = ctx.createLinearGradient(x, y, x, y + turfH);
      turf.addColorStop(0, '#4ADE80');
      turf.addColorStop(1, '#15803D');
      ctx.fillStyle = turf;
      ctx.fillRect(x, y, w, turfH);
      // Scalloped turf blades
      ctx.fillStyle = '#15803D';
      for (let gx = x + 6; gx < x + w; gx += 12) {
        ctx.beginPath();
        ctx.arc(gx, y + turfH, 4, 0, Math.PI);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(220, 252, 231, 0.65)';
      ctx.fillRect(x, y, w, 2);
    } else if (skin === 'timber_plank') {
      const wood = ctx.createLinearGradient(x, y, x, y + h);
      wood.addColorStop(0, '#B45309');
      wood.addColorStop(0.55, '#92400E');
      wood.addColorStop(1, '#78350F');
      ctx.fillStyle = wood;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(69, 26, 3, 0.48)';
      ctx.lineWidth = 1;
      for (let ly = y + 4; ly < y + h - 2; ly += 5) {
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
        ctx.stroke();
      }
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(x + 6, y + h / 2, 2, 0, Math.PI * 2);
      ctx.arc(x + w - 6, y + h / 2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
      ctx.fillRect(x, y, w, 2);
    } else if (skin === 'ice_crystal') {
      const ice = ctx.createLinearGradient(x, y, x, y + h);
      ice.addColorStop(0, '#E0F2FE');
      ice.addColorStop(0.35, '#7DD3FC');
      ice.addColorStop(1, '#0284C7');
      ctx.fillStyle = ice;
      ctx.fillRect(x, y, w, h);
      // Specular diagonal crystal facets
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      for (let fx = x + 6; fx < x + w; fx += 28) {
        ctx.beginPath();
        ctx.moveTo(fx, y);
        ctx.lineTo(fx + 10, y);
        ctx.lineTo(fx + 2, y + h);
        ctx.lineTo(fx - 6, y + h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(x, y, w, 2.5);
    } else if (skin === 'neon_glass') {
      ctx.fillStyle = 'rgba(15, 23, 56, 0.78)';
      ctx.fillRect(x, y, w, h);
      const bar = ctx.createLinearGradient(x, y, x + w, y);
      bar.addColorStop(0, '#2BE4FF');
      bar.addColorStop(0.5, '#9B83FF');
      bar.addColorStop(1, '#2BE4FF');
      ctx.fillStyle = bar;
      ctx.fillRect(x, y, w, 3);
      ctx.strokeStyle = 'rgba(43, 228, 255, 0.65)';
      ctx.lineWidth = 1.6;
      this.roundRect(ctx, x + 0.8, y + 0.8, w - 1.6, h - 1.6, r);
      ctx.stroke();
    } else if (skin === 'steel_girder') {
      const steel = ctx.createLinearGradient(x, y, x, y + h);
      steel.addColorStop(0, '#94A3B8');
      steel.addColorStop(0.4, '#475569');
      steel.addColorStop(1, '#1E293B');
      ctx.fillStyle = steel;
      ctx.fillRect(x, y, w, h);
      // Truss cross-beams
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.lineWidth = 1.4;
      for (let tx = x; tx < x + w; tx += 18) {
        ctx.beginPath();
        ctx.moveTo(tx, y + 2);
        ctx.lineTo(tx + 18, y + h - 2);
        ctx.moveTo(tx + 18, y + 2);
        ctx.lineTo(tx, y + h - 2);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + rim * 0.14})`;
      ctx.fillRect(x, y, w, 2.5);
    }

    ctx.restore();
  }

  private drawSkinnedBoardCell(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    fallbackColor: string,
    visited: boolean,
    skin: StudioBoardSkin
  ): void {
    const palMap: Record<Exclude<StudioBoardSkin, 'default'>, { top: string; bot: string; border: string; hi: string }> = {
      circuit_neon: visited
        ? { top: '#0E4C6E', bot: '#0A2540', border: '#2BE4FF', hi: 'rgba(43,228,255,0.45)' }
        : { top: '#132046', bot: '#0B122B', border: 'rgba(43,228,255,0.3)', hi: 'rgba(155,131,255,0.22)' },
      stone_ruins: visited
        ? { top: '#78716C', bot: '#44403C', border: '#FDE68A', hi: 'rgba(254,243,199,0.35)' }
        : { top: '#57534E', bot: '#292524', border: 'rgba(168,162,158,0.35)', hi: 'rgba(255,255,255,0.14)' },
      meadow_tiles: visited
        ? { top: '#22C55E', bot: '#15803D', border: '#BEF264', hi: 'rgba(255,255,255,0.38)' }
        : { top: '#166534', bot: '#14532D', border: 'rgba(134,239,172,0.32)', hi: 'rgba(134,239,172,0.2)' },
      frost_glass: visited
        ? { top: '#38BDF8', bot: '#0369A1', border: '#E0F2FE', hi: 'rgba(255,255,255,0.55)' }
        : { top: '#1E3A5F', bot: '#0F2544', border: 'rgba(186,230,253,0.36)', hi: 'rgba(224,242,254,0.26)' },
    };
    const theme = skin === 'default' ? null : palMap[skin];
    if (!theme) {
      ctx.fillStyle = fallbackColor;
      this.roundRect(ctx, x, y, w, h, radius);
      ctx.fill();
      return;
    }

    ctx.save();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, theme.top);
    g.addColorStop(1, theme.bot);
    ctx.fillStyle = g;
    this.roundRect(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = visited ? 1.8 : 1.1;
    ctx.stroke();
    ctx.fillStyle = theme.hi;
    this.roundRect(ctx, x + 4, y + 2, Math.max(4, w - 8), 3, 1.5);
    ctx.fill();
    ctx.restore();
  }

  private drawSkinnedAnchor(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    color: string,
    skin: StudioAnchorSkin,
    elapsedSec: number,
    id: string
  ): void {
    const seedNum = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    ctx.save();

    if (this.anchorTexLoaded && this.anchorTexImg && this.anchorTexImg.naturalWidth > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();
      ctx.drawImage(this.anchorTexImg, cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (skin === 'gas_giant') {
      // Back ring arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.34);
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
      ctx.lineWidth = Math.max(2.5, r * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.65, r * 0.42, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Banded planet sphere
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();
      const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.12, cx, cy, r);
      grad.addColorStop(0, '#FFFBEB');
      grad.addColorStop(0.32, color);
      grad.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(cx - r, cy - r * 0.38, r * 2, r * 0.22);
      ctx.fillStyle = 'rgba(15,23,42,0.26)';
      ctx.fillRect(cx - r, cy + r * 0.08, r * 2, r * 0.24);
      ctx.restore();

      // Front ring arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.34);
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.78)';
      ctx.lineWidth = Math.max(2.5, r * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.65, r * 0.42, 0, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    } else if (skin === 'crater_moon') {
      const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
      grad.addColorStop(0, '#F8FAFC');
      grad.addColorStop(0.45, color);
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.32, cy - r * 0.16, r * 0.24, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.32, cy + r * 0.26, r * 0.2, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.16, cy - r * 0.36, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin === 'paper_lantern') {
      const glowG = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.45);
      glowG.addColorStop(0, '#FEF08A');
      glowG.addColorStop(0.55, color);
      glowG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowG;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.92, r * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.48, r * 1.02, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - r * 0.45, cy - r * 1.12, r * 0.9, r * 0.22);
      ctx.fillRect(cx - r * 0.42, cy + r * 0.92, r * 0.84, r * 0.2);
    } else if (skin === 'crystal_star') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedSec * 0.8 + seedNum * 0.3);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? r * 1.15 : r * 0.72;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (skin === 'candy_world') {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.65);
      for (let s = -r * 1.5; s <= r * 1.5; s += r * 0.56) {
        ctx.fillRect(s, -r * 1.5, r * 0.24, r * 3);
      }
      ctx.restore();
      ctx.restore();
      // Glossy dome highlight
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin === 'magma_core') {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, '#FDE047');
      grad.addColorStop(0.42, '#EA580C');
      grad.addColorStop(0.82, '#450A0A');
      grad.addColorStop(1, '#1C1917');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.7, cy - r * 0.2);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.15);
      ctx.lineTo(cx + r * 0.65, cy - r * 0.3);
      ctx.moveTo(cx - r * 0.1, cy + r * 0.15);
      ctx.lineTo(cx + r * 0.22, cy + r * 0.72);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawSkinnedOrbiter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    angle: number,
    skin: StudioOrbiterSkin,
    accent: string,
    elapsedSec: number
  ): void {
    ctx.save();
    ctx.translate(x, y);

    if (skin === 'mini_rocket') {
      ctx.rotate(angle);
      // Thruster flame
      const flick = 0.8 + Math.sin(elapsedSec * 42) * 0.25;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.36);
      ctx.lineTo(-r * (1.75 + flick * 0.45), 0);
      ctx.lineTo(-r * 0.9, r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.18);
      ctx.lineTo(-r * 1.4, 0);
      ctx.lineTo(-r * 0.9, r * 0.18);
      ctx.closePath();
      ctx.fill();
      // Fins
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.48);
      ctx.lineTo(-r * 1.05, -r * 0.98);
      ctx.lineTo(-r * 0.85, -r * 0.28);
      ctx.closePath();
      ctx.moveTo(-r * 0.35, r * 0.48);
      ctx.lineTo(-r * 1.05, r * 0.98);
      ctx.lineTo(-r * 0.85, r * 0.28);
      ctx.closePath();
      ctx.fill();
      // Hull
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.quadraticCurveTo(r * 0.65, -r * 0.68, -r * 0.88, -r * 0.56);
      ctx.lineTo(-r * 0.88, r * 0.56);
      ctx.quadraticCurveTo(r * 0.65, r * 0.68, r * 1.45, 0);
      ctx.closePath();
      ctx.fill();
      // Nosecone
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(r * 1.45, 0);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.38, r * 0.55, -r * 0.46);
      ctx.lineTo(r * 0.55, r * 0.46);
      ctx.quadraticCurveTo(r * 0.95, r * 0.38, r * 1.45, 0);
      ctx.closePath();
      ctx.fill();
      // Cockpit window
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(r * 0.05, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.14, -r * 0.08, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (skin === 'star_drone') {
      ctx.rotate(elapsedSec * 2.6);
      ctx.fillStyle = accent;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? r * 1.38 : r * 0.52;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (skin === 'plasma_orb') {
      const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.5);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.45, accent);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.25, r * 0.48, elapsedSec * 3.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // comet_glow / default
    const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.6);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.5, accent);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSkinnedGoalBeacon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    color: string,
    skin: string,
    elapsedSec: number,
    glow: number
  ): void {
    ctx.save();
    if (skin === 'crown_portal') {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 1.15);
      grad.addColorStop(0, 'rgba(7, 11, 30, 0.12)');
      grad.addColorStop(0.75, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.82, elapsedSec * 1.2, elapsedSec * 1.2 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Golden crown crest above beacon
      const cw = r * 0.56;
      const ch = r * 0.34;
      const topY = cy - r - 6;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.5, topY);
      ctx.lineTo(cx - cw * 0.58, topY - ch);
      ctx.lineTo(cx - cw * 0.2, topY - ch * 0.45);
      ctx.lineTo(cx, topY - ch * 1.15);
      ctx.lineTo(cx + cw * 0.2, topY - ch * 0.45);
      ctx.lineTo(cx + cw * 0.58, topY - ch);
      ctx.lineTo(cx + cw * 0.5, topY);
      ctx.closePath();
      ctx.fill();
    } else if (skin === 'castle_arch') {
      const aw = r * 1.75;
      const ah = r * 1.45;
      const left = cx - aw / 2;
      const top = cy - ah / 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      this.roundRect(ctx, left + 12, top + 16, aw - 24, ah - 16, (aw - 24) / 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      this.roundRect(ctx, left + 10, top + 14, aw - 20, ah - 14, (aw - 20) / 2);
      ctx.stroke();
      // Castle battlements along top
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(left + 6 + i * ((aw - 18) / 4), top + 2, 12, 10);
      }
      // Small side flags
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.moveTo(left + 12, top + 2);
      ctx.lineTo(left + 12, top - 16);
      ctx.lineTo(left + 26, top - 10);
      ctx.lineTo(left + 12, top - 4);
      ctx.moveTo(left + aw - 12, top + 2);
      ctx.lineTo(left + aw - 12, top - 16);
      ctx.lineTo(left + aw - 26, top - 10);
      ctx.lineTo(left + aw - 12, top - 4);
      ctx.fill();
    } else if (skin === 'star_burst') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedSec * 0.65);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.2;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const rr = i % 2 === 0 ? r * 1.28 : r * 0.72;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      if (glow > 0.05) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 10 + glow * 10;
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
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
