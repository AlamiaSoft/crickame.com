import type { StudioHeroState, StudioSceneIR, StudioSimulationSnapshot } from '@crickiq/game-engine';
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

    // 1. Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // 2. Parallax cosmic starfield
    const pxOff = (-scene.camera.x * 0.16) % Math.max(1, vw);
    const pyOff = (-scene.camera.y * 0.18) % 120;
    ctx.fillStyle = `rgba(124, 238, 255, ${0.14 + exposure * 0.08})`;
    for (let i = 0; i < 20; i++) {
      const sx = ((i * 73 + 29 + pxOff + vw * 2) % (vw - 16)) + 8;
      const sy = ((i * 97 + pyOff + vh * 2) % (vh - 16)) + 8;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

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
