/**
 * Canvas Particle Engine
 * 60fps GPU-accelerated micro-particles (sparks, stars, confetti) with zero external dependencies.
 * Automatically halts rendering when inactive, safely cleans up, and respects prefers-reduced-motion.
 */

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'confetti';
  rotation?: number;
  vRot?: number;
}

export class ParticleEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: Particle[] = [];
  private animFrameId: number | null = null;
  private isReducedMotion: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.isReducedMotion = mediaQuery.matches;
      mediaQuery.addEventListener?.('change', (e) => {
        this.isReducedMotion = e.matches;
      });
    }
  }

  private ensureCanvas(): boolean {
    if (this.isReducedMotion || typeof document === 'undefined') return false;

    if (!this.canvas || !this.canvas.isConnected) {
      let el = document.getElementById('gpad-juice-canvas') as HTMLCanvasElement | null;
      if (!el) {
        el = document.createElement('canvas');
        el.id = 'gpad-juice-canvas';
        el.style.position = 'fixed';
        el.style.top = '0';
        el.style.left = '0';
        el.style.width = '100vw';
        el.style.height = '100vh';
        el.style.pointerEvents = 'none';
        el.style.zIndex = '9999';
        document.body.appendChild(el);
      }
      this.canvas = el;
      this.ctx = el.getContext('2d');
      this.resizeCanvas();
      window.addEventListener('resize', this.resizeCanvas);
    }
    return !!this.ctx;
  }

  private resizeCanvas = (): void => {
    if (!this.canvas) return;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    if (this.ctx) {
      this.ctx.scale(dpr, dpr);
    }
  };

  /**
   * Emit gold/accent sparks from a point (e.g. checkpoint reached or card flipped)
   */
  public createSparks(x: number, y: number, count: number = 12, color: string = '#FFC21C'): void {
    if (this.isReducedMotion || !this.ensureCanvas()) return;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 2 + Math.random() * 4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 20 + Math.random() * 15,
        shape: 'circle',
      });
    }
    this.startLoop();
  }

  /**
   * Emit playful stars for Kids Zone milestones and matches
   */
  public createStars(x: number, y: number, count: number = 8, colors: string[] = ['#FFD700', '#FF69B4', '#00F0FF', '#7000FF']): void {
    if (this.isReducedMotion || !this.ensureCanvas()) return;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 3.5;
      const color = colors[Math.floor(Math.random() * colors.length)] ?? '#FFD700';
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5, // gentle upward drift
        size: 5 + Math.random() * 4,
        color,
        alpha: 1,
        life: 0,
        maxLife: 30 + Math.random() * 20,
        shape: 'star',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.2,
      });
    }
    this.startLoop();
  }

  /**
   * Emit celebratory confetti across the screen on victory
   */
  public createConfetti(
    originX?: number,
    originY?: number,
    count: number = 45,
    colors: string[] = ['#FF4D8D', '#22C55E', '#3B82F6', '#FFC21C', '#A855F7']
  ): void {
    if (this.isReducedMotion || !this.ensureCanvas()) return;

    const startX = originX ?? (typeof window !== 'undefined' ? window.innerWidth / 2 : 200);
    const startY = originY ?? (typeof window !== 'undefined' ? window.innerHeight * 0.4 : 200);

    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9; // fountain upwards
      const speed = 5 + Math.random() * 8;
      const color = colors[Math.floor(Math.random() * colors.length)] ?? '#FFC21C';
      this.particles.push({
        x: startX + (Math.random() - 0.5) * 60,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 5 + Math.random() * 5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 55 + Math.random() * 35,
        shape: 'confetti',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.25,
      });
    }
    this.startLoop();
  }

  private startLoop(): void {
    if (this.animFrameId === null && typeof window !== 'undefined') {
      this.animFrameId = window.requestAnimationFrame(this.renderLoop);
    }
  }

  private renderLoop = (): void => {
    if (!this.ctx || !this.canvas) {
      this.animFrameId = null;
      return;
    }

    this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.life++;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }

      p.x += p.vx;
      p.y += p.vy;
      if (p.shape === 'confetti') {
        p.vy += 0.22; // gravity
        p.vx *= 0.98; // air resistance
      } else if (p.shape === 'star') {
        p.vy += 0.08;
        p.vx *= 0.96;
      } else {
        p.vx *= 0.93;
        p.vy *= 0.93;
      }

      p.alpha = 1 - p.life / p.maxLife;

      this.ctx.save();
      this.ctx.globalAlpha = Math.max(0, p.alpha);
      this.ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        this.ctx.fill();
      } else if (p.shape === 'confetti') {
        if (p.rotation !== undefined && p.vRot !== undefined) {
          p.rotation += p.vRot;
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rotation);
          this.ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.6);
        } else {
          this.ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
        }
      } else if (p.shape === 'star') {
        if (p.rotation !== undefined && p.vRot !== undefined) {
          p.rotation += p.vRot;
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate(p.rotation);
          this.drawStar(0, 0, 5, p.size, p.size * 0.5);
        } else {
          this.drawStar(p.x, p.y, 5, p.size, p.size * 0.5);
        }
      }
      this.ctx.restore();
    }

    if (this.particles.length > 0) {
      this.animFrameId = window.requestAnimationFrame(this.renderLoop);
    } else {
      this.animFrameId = null;
    }
  };

  private drawStar(cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number): void {
    if (!this.ctx) return;
    let rot = (Math.PI / 2) * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    this.ctx.beginPath();
    this.ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      this.ctx.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      this.ctx.lineTo(x, y);
      rot += step;
    }
    this.ctx.lineTo(cx, cy - outerRadius);
    this.ctx.closePath();
    this.ctx.fill();
  }
}

export const particles = new ParticleEngine();
