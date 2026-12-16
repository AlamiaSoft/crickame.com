import type { StudioHeroState, StudioSimulationSnapshot } from '@crickiq/game-engine';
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

const STATE_FRAME_MAP: Record<StudioHeroState, number[]> = {
  idle: [0, 1],
  run: [0, 1],
  jump: [2],
  fall: [3],
  wall_slide: [4, 5],
  dash: [4],
  claw_hang: [4, 5],
  tumble: [6],
  hurt: [6],
  celebrate: [7],
};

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
    if (spriteUrl) {
      this.setSpriteUrl(spriteUrl);
    }
    if (enemyUrl) {
      this.setEnemySpriteUrl(enemyUrl);
    }
    if (collectibleUrl) {
      this.setCollectibleSpriteUrl(collectibleUrl);
    }
    this.unsubscribeVisual = subscribePlatformVisualSettings((next) => {
      this.visualSettings = next;
    });
  }

  public setEnemySpriteUrl(url: string): void {
    if (!url || url === this.enemyUrl) return;
    this.enemyUrl = url;
    this.enemyLoaded = false;
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.enemyLoaded = true;
    };
    img.src = url;
    this.enemyImg = img;
  }

  public setCollectibleSpriteUrl(url: string): void {
    if (!url || url === this.collectibleUrl) return;
    this.collectibleUrl = url;
    this.collectibleLoaded = false;
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.collectibleLoaded = true;
    };
    img.src = url;
    this.collectibleImg = img;
  }

  public setSpriteUrl(url: string): void {
    if (!url || url === this.spriteUrl) return;
    this.spriteUrl = url;
    this.spriteLoaded = false;
    if (typeof Image === 'undefined') return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.spriteLoaded = true;
    };
    img.src = url;
    this.spriteImg = img;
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

  public render(
    ctx: CanvasRenderingContext2D,
    snapshot: StudioSimulationSnapshot,
    width: number,
    height: number
  ): void {
    if (snapshot.worldMode === 'side_scroll') {
      this.renderSideScroller(ctx, snapshot, width, height);
      return;
    }

    const scaleX = width / Math.max(1, snapshot.viewportWidth);
    const scaleY = height / Math.max(1, snapshot.viewportHeight);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (width - snapshot.viewportWidth * scale) / 2;
    const offsetY = (height - snapshot.viewportHeight * scale) / 2;

    const glow = this.visualSettings.studio.neonGlow;
    const exposure = this.visualSettings.studio.lighting;
    const rim = this.visualSettings.studio.neonRim;

    // 1. Cosmic Luminous Background + Parallax Tower Tiers
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, snapshot.feverActive ? '#170E36' : '#081022');
    bgGrad.addColorStop(0.55, '#0F1B38');
    bgGrad.addColorStop(1, '#091124');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Subtle parallax stars & skyline silhouettes
    const parallaxOffset = (-snapshot.cameraY * 0.18) % 120;
    ctx.fillStyle = `rgba(124, 238, 255, ${0.14 + exposure * 0.08})`;
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 73 + 29) % (snapshot.viewportWidth - 20)) + 10;
      const sy = ((i * 97 + parallaxOffset + snapshot.viewportHeight * 2) % snapshot.viewportHeight);
      const r = i % 3 === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tower side rails
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fillRect(0, 0, 12, snapshot.viewportHeight);
    ctx.fillRect(snapshot.viewportWidth - 12, 0, 12, snapshot.viewportHeight);

    ctx.save();
    ctx.translate(0, -snapshot.cameraY);

    // Summit Beacon Banner at target height
    const summitY = snapshot.viewportHeight - 110 - snapshot.summitTargetBars * 24 - 36;
    if (summitY > snapshot.cameraY - 120 && summitY < snapshot.cameraY + snapshot.viewportHeight) {
      const flagGrad = ctx.createLinearGradient(20, summitY, snapshot.viewportWidth - 20, summitY);
      flagGrad.addColorStop(0, 'rgba(250, 204, 21, 0.05)');
      flagGrad.addColorStop(0.5, 'rgba(250, 204, 21, 0.28)');
      flagGrad.addColorStop(1, 'rgba(250, 204, 21, 0.05)');
      ctx.fillStyle = flagGrad;
      ctx.fillRect(20, summitY - 14, snapshot.viewportWidth - 40, 28);
      ctx.fillStyle = '#FACC15';
      ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ SUMMIT GOAL ★', snapshot.viewportWidth / 2, summitY + 4);
    }

    // 2. Render Luminous 3D Beveled Bars (outline-free depth)
    for (const bar of snapshot.bars) {
      const radius = Math.min(9, bar.height / 2);
      const barGrad = ctx.createLinearGradient(bar.x, bar.y, bar.x, bar.y + bar.height);
      if (bar.floorIndex === 0) {
        barGrad.addColorStop(0, '#334155');
        barGrad.addColorStop(1, '#1E293B');
      } else if (bar.landed) {
        barGrad.addColorStop(0, '#38BDF8');
        barGrad.addColorStop(1, '#1D4ED8');
      } else {
        barGrad.addColorStop(0, '#2BE4FF');
        barGrad.addColorStop(0.6, '#2563EB');
        barGrad.addColorStop(1, '#1E3A8A');
      }

      ctx.save();
      if (glow > 0.05 && !bar.landed && bar.floorIndex > 0) {
        ctx.shadowColor = snapshot.feverActive ? '#E879F9' : '#2BE4FF';
        ctx.shadowBlur = 10 + glow * 16;
      }
      ctx.fillStyle = barGrad;
      this.roundRect(ctx, bar.x, bar.y, bar.width, bar.height, radius);
      ctx.fill();
      ctx.restore();

      // Top luminous specular rim
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + rim * 0.2})`;
      this.roundRect(ctx, bar.x + 4, bar.y + 1.5, Math.max(0, bar.width - 8), 3, 1.5);
      ctx.fill();

      // Center "Perfect!" sweet spot zone on active bars
      if (bar.floorIndex > 0 && bar.perfectZoneWidth > 0) {
        const pzX = bar.x + (bar.width - bar.perfectZoneWidth) / 2;
        ctx.fillStyle = bar.landed ? 'rgba(250, 204, 21, 0.35)' : 'rgba(250, 204, 21, 0.85)';
        this.roundRect(ctx, pzX, bar.y + 1, bar.perfectZoneWidth, 4.5, 2);
        ctx.fill();
      }
    }

    // 3. Process fresh events into popups & burst particles
    if (snapshot.tick !== this.lastSeenTick) {
      for (const ev of snapshot.recentEvents) {
        if (ev.tick <= this.lastSeenTick) continue;
        if (ev.type === 'rules.perfect_landing') {
          const combo = Number(ev.payload?.combo ?? 1);
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y + 18, '#FACC15', 10);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 28,
            text: `PERFECT! ×${combo}`,
            color: '#FDE047',
            life: 0.75,
            maxLife: 0.75,
          });
        } else if (ev.type === 'actor.claw_save') {
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y, '#38BDF8', 8);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 26,
            text: 'CLAW SAVE!',
            color: '#38BDF8',
            life: 0.7,
            maxLife: 0.7,
          });
        } else if (ev.type === 'actor.side_knockoff') {
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y, '#FB7185', 12);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 22,
            text: 'KNOCKED!',
            color: '#FB7185',
            life: 0.85,
            maxLife: 0.85,
          });
        } else if (ev.type === 'rules.fever_activated') {
          this.popups.push({
            x: snapshot.viewportWidth / 2,
            y: snapshot.hero.y - 46,
            text: '★ FEVER SHIELD! ★',
            color: '#E879F9',
            life: 0.95,
            maxLife: 0.95,
          });
        }
      }
      this.lastSeenTick = snapshot.tick;
    }

    // 4. Draw Hero (Animated Sprite Sheet or Clean Vector Cat Fallback)
    const hero = snapshot.hero;
    ctx.save();
    ctx.translate(hero.x, hero.y);
    if (hero.state === 'tumble') {
      ctx.rotate((hero.tumbleAngleDeg * Math.PI) / 180);
    } else if (hero.facing < 0) {
      ctx.scale(-1, 1);
    }

    if (snapshot.shieldCount > 0) {
      ctx.strokeStyle = 'rgba(43, 228, 255, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, hero.width * 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.spriteLoaded && this.spriteImg) {
      const frames = STATE_FRAME_MAP[hero.state] ?? [0];
      const animIdx = Math.floor(snapshot.elapsedSec * 7) % frames.length;
      const frame = frames[animIdx] ?? 0;
      const cols = 4;
      const rows = 2;
      const cellW = this.spriteImg.naturalWidth / cols;
      const cellH = this.spriteImg.naturalHeight / rows;
      const col = frame % cols;
      const row = Math.floor(frame / cols);
      const drawSize = hero.width * 1.32;
      ctx.drawImage(
        this.spriteImg,
        col * cellW,
        row * cellH,
        cellW,
        cellH,
        -drawSize / 2,
        -drawSize / 2 - 4,
        drawSize,
        drawSize
      );
    } else {
      this.drawFallbackCat(ctx, hero.width, hero.state);
    }
    ctx.restore();

    // 5. Particles & Popups
    const dtApprox = 1 / 60;
    this.particles = this.particles.filter((p) => {
      p.life -= dtApprox;
      p.x += p.vx * dtApprox;
      p.y += p.vy * dtApprox;
      p.vy += 320 * dtApprox;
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
      pop.y -= 28 * dtApprox;
      if (pop.life <= 0) return false;
      ctx.globalAlpha = Math.min(1, pop.life / pop.maxLife + 0.2);
      ctx.fillStyle = pop.color;
      ctx.font = '800 13px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      return true;
    });
    ctx.globalAlpha = 1;

    ctx.restore(); // camera
    ctx.restore(); // viewport transform
  }

  private renderSideScroller(
    ctx: CanvasRenderingContext2D,
    snapshot: StudioSimulationSnapshot,
    width: number,
    height: number
  ): void {
    const scaleX = width / Math.max(1, snapshot.viewportWidth);
    const scaleY = height / Math.max(1, snapshot.viewportHeight);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (width - snapshot.viewportWidth * scale) / 2;
    const offsetY = (height - snapshot.viewportHeight * scale) / 2;
    const camX = snapshot.cameraX ?? 0;

    const glow = this.visualSettings.studio.neonGlow;
    const exposure = this.visualSettings.studio.lighting;
    const rim = this.visualSettings.studio.neonRim;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#071024');
    bgGrad.addColorStop(0.6, '#0E1C3D');
    bgGrad.addColorStop(1, '#091229');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Parallax stars & distant skyline pillars
    ctx.fillStyle = `rgba(124, 238, 255, ${0.14 + exposure * 0.08})`;
    for (let i = 0; i < 22; i++) {
      const sx = (((i * 89 - camX * 0.16) % snapshot.viewportWidth) + snapshot.viewportWidth) % snapshot.viewportWidth;
      const sy = 20 + ((i * 53) % Math.max(80, snapshot.viewportHeight - 130));
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(-camX, 0);

    // Platforms
    for (const plat of snapshot.platforms ?? []) {
      if (plat.collapsed) continue;
      if (plat.x + plat.width < camX - 40 || plat.x > camX + snapshot.viewportWidth + 40) continue;
      const grad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.height);
      if (plat.kind === 'ground') {
        grad.addColorStop(0, '#1E3A8A');
        grad.addColorStop(0.25, '#172554');
        grad.addColorStop(1, '#090D1C');
      } else if (plat.kind === 'bouncy') {
        grad.addColorStop(0, '#FDE047');
        grad.addColorStop(1, '#EA580C');
      } else if (plat.kind === 'moving') {
        grad.addColorStop(0, '#A855F7');
        grad.addColorStop(1, '#4C1D95');
      } else {
        grad.addColorStop(0, '#38BDF8');
        grad.addColorStop(1, '#1E3A8A');
      }
      ctx.save();
      if (glow > 0.05 && plat.kind !== 'ground') {
        ctx.shadowColor = plat.kind === 'bouncy' ? '#FACC15' : '#2BE4FF';
        ctx.shadowBlur = 8 + glow * 14;
      }
      ctx.fillStyle = grad;
      this.roundRect(ctx, plat.x, plat.y, plat.width, plat.height, plat.kind === 'ground' ? 6 : 8);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + rim * 0.22})`;
      this.roundRect(ctx, plat.x + 4, plat.y + 1.5, Math.max(0, plat.width - 8), 3, 1.5);
      ctx.fill();
    }

    // Hazards (Crystal Spikes)
    for (const haz of snapshot.hazards ?? []) {
      if (haz.x + haz.width < camX - 20 || haz.x > camX + snapshot.viewportWidth + 20) continue;
      ctx.fillStyle = '#FB7185';
      const teeth = 3;
      const step = haz.width / teeth;
      for (let i = 0; i < teeth; i++) {
        ctx.beginPath();
        ctx.moveTo(haz.x + i * step, haz.y + haz.height);
        ctx.lineTo(haz.x + (i + 0.5) * step, haz.y);
        ctx.lineTo(haz.x + (i + 1) * step, haz.y + haz.height);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Checkpoint Flag
    const cp = snapshot.checkpoint;
    if (cp) {
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(cp.x + 10, cp.y, 4, cp.height);
      ctx.fillStyle = cp.activated ? '#22C55E' : '#FACC15';
      ctx.beginPath();
      ctx.moveTo(cp.x + 14, cp.y + 4);
      ctx.lineTo(cp.x + 34, cp.y + 12);
      ctx.lineTo(cp.x + 14, cp.y + 22);
      ctx.closePath();
      ctx.fill();
    }

    // Goal Portal
    const goal = snapshot.goal;
    if (goal) {
      const unlocked = !goal.requiresKey || Boolean(snapshot.hasKey);
      ctx.save();
      ctx.shadowColor = unlocked ? '#22D3EE' : '#F43F5E';
      ctx.shadowBlur = 14 + glow * 16;
      const portalGrad = ctx.createRadialGradient(
        goal.x + goal.width / 2,
        goal.y + goal.height / 2,
        4,
        goal.x + goal.width / 2,
        goal.y + goal.height / 2,
        goal.width * 0.85
      );
      portalGrad.addColorStop(0, '#FFFFFF');
      portalGrad.addColorStop(0.55, unlocked ? '#22D3EE' : '#FB7185');
      portalGrad.addColorStop(1, 'rgba(15, 23, 42, 0.1)');
      ctx.fillStyle = portalGrad;
      this.roundRect(ctx, goal.x, goal.y, goal.width, goal.height, 18);
      ctx.fill();
      ctx.restore();
    }

    // Collectibles
    for (const item of snapshot.collectibles ?? []) {
      if (item.collected) continue;
      const bob = Math.sin(snapshot.elapsedSec * 5 + item.id) * 4;
      const drawY = item.y + bob;
      if (item.kind === 'key') {
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(item.x - 4, drawY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(item.x + 2, drawY - 2.5, 13, 5);
        ctx.fillRect(item.x + 10, drawY + 2, 3, 5);
      } else if (this.collectibleLoaded && this.collectibleImg) {
        const frame = Math.floor(snapshot.elapsedSec * 9 + item.id) % 4;
        const cellW = this.collectibleImg.naturalWidth / 4;
        const cellH = this.collectibleImg.naturalHeight / 2;
        const sz = item.radius * 2.5;
        ctx.drawImage(this.collectibleImg, frame * cellW, 0, cellW, cellH, item.x - sz / 2, drawY - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(item.x, drawY, item.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Patrol Enemies
    for (const enemy of snapshot.enemies ?? []) {
      if (!enemy.alive) continue;
      ctx.save();
      ctx.translate(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
      if (enemy.vx < 0) ctx.scale(-1, 1);
      if (this.enemyLoaded && this.enemyImg) {
        const frame = Math.floor(snapshot.elapsedSec * 8 + enemy.id) % 4;
        const cellW = this.enemyImg.naturalWidth / 4;
        const cellH = this.enemyImg.naturalHeight / 2;
        const sz = enemy.width * 1.35;
        ctx.drawImage(this.enemyImg, frame * cellW, 0, cellW, cellH, -sz / 2, -sz / 2 - 2, sz, sz);
      } else {
        ctx.fillStyle = '#E11D48';
        this.roundRect(ctx, -enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height, 10);
        ctx.fill();
      }
      ctx.restore();
    }

    // Events -> bursts & floating popups
    if (snapshot.tick !== this.lastSeenTick) {
      for (const ev of snapshot.recentEvents) {
        if (ev.tick <= this.lastSeenTick) continue;
        if (ev.type === 'actor.enemy_stomped') {
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y + 18, '#FDE047', 10);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 24,
            text: `STOMP! +${Number(ev.payload?.points ?? 150)}`,
            color: '#FDE047',
            life: 0.7,
            maxLife: 0.7,
          });
        } else if (ev.type === 'actor.key_picked') {
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y, '#FACC15', 14);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 28,
            text: 'KEY UNLOCKED!',
            color: '#FDE047',
            life: 0.9,
            maxLife: 0.9,
          });
        } else if (ev.type === 'world.checkpoint_reached') {
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 28,
            text: 'CHECKPOINT!',
            color: '#4ADE80',
            life: 0.9,
            maxLife: 0.9,
          });
        } else if (ev.type === 'actor.hero_damaged') {
          this.spawnBurst(snapshot.hero.x, snapshot.hero.y, '#FB7185', 12);
          this.popups.push({
            x: snapshot.hero.x,
            y: snapshot.hero.y - 24,
            text: 'OUCH!',
            color: '#FB7185',
            life: 0.8,
            maxLife: 0.8,
          });
        }
      }
      this.lastSeenTick = snapshot.tick;
    }

    // Hero
    const hero = snapshot.hero;
    const invulnFlicker = (snapshot.invulnMs ?? 0) > 0 && Math.floor(snapshot.elapsedSec * 18) % 2 === 0;
    if (!invulnFlicker) {
      ctx.save();
      ctx.translate(hero.x, hero.y);
      if (hero.facing < 0) ctx.scale(-1, 1);
      if (this.spriteLoaded && this.spriteImg) {
        const frames = STATE_FRAME_MAP[hero.state] ?? [0];
        const frame = frames[Math.floor(snapshot.elapsedSec * 9) % frames.length] ?? 0;
        const cols = 4;
        const rows = 2;
        const cellW = this.spriteImg.naturalWidth / cols;
        const cellH = this.spriteImg.naturalHeight / rows;
        const col = frame % cols;
        const row = Math.floor(frame / cols);
        const drawSize = hero.width * 1.35;
        ctx.drawImage(
          this.spriteImg,
          col * cellW,
          row * cellH,
          cellW,
          cellH,
          -drawSize / 2,
          -drawSize / 2 - 4,
          drawSize,
          drawSize
        );
      } else {
        this.drawFallbackCat(ctx, hero.width, hero.state);
      }
      ctx.restore();
    }

    // Particles & Popups
    const dtApprox = 1 / 60;
    this.particles = this.particles.filter((p) => {
      p.life -= dtApprox;
      p.x += p.vx * dtApprox;
      p.y += p.vy * dtApprox;
      p.vy += 320 * dtApprox;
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
      pop.y -= 28 * dtApprox;
      if (pop.life <= 0) return false;
      ctx.globalAlpha = Math.min(1, pop.life / pop.maxLife + 0.2);
      ctx.fillStyle = pop.color;
      ctx.font = '800 13px "Bricolage Grotesque", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pop.text, pop.x, pop.y);
      return true;
    });
    ctx.globalAlpha = 1;

    ctx.restore(); // camera
    ctx.restore(); // viewport
  }

  private drawFallbackCat(ctx: CanvasRenderingContext2D, size: number, state: StudioHeroState): void {
    const r = size * 0.44;
    ctx.fillStyle = state === 'tumble' ? '#FB7185' : '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 2, r, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, -r * 0.3);
    ctx.lineTo(-r * 0.45, -r * 1.15);
    ctx.lineTo(-r * 0.05, -r * 0.6);
    ctx.moveTo(r * 0.75, -r * 0.3);
    ctx.lineTo(r * 0.45, -r * 1.15);
    ctx.lineTo(r * 0.05, -r * 0.6);
    ctx.fill();
    // Cyan bandana
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(-r * 0.72, r * 0.25, r * 1.44, 5);
    // Eyes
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
