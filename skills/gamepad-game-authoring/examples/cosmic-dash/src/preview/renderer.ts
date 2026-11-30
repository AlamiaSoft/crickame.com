import { CosmicState } from '../domain/types';

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  brightness: number;
}

export class CosmicCanvasRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private stars: Star[] = [];
  private pulseTimer = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D context not available');
    this.ctx = context;
    this.initStars();
  }

  private initStars() {
    this.stars = [];
    const count = 90;
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        speed: Math.random() * 60 + 20,
        size: Math.random() * 1.8 + 0.6,
        brightness: Math.random() * 0.7 + 0.3,
      });
    }
  }

  resize(width: number, height: number) {
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.initStars();
    }
  }

  render(state: CosmicState, dt: number) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.pulseTimer += dt * 4;

    // 1. Deep Space Clear with Subtle Radial Nebula
    ctx.fillStyle = '#050814';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.75);
    grad.addColorStop(0, 'rgba(15, 23, 50, 0.6)');
    grad.addColorStop(1, 'rgba(5, 8, 20, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Parallax Starfield
    for (const star of this.stars) {
      star.y += star.speed * dt;
      if (star.y > h) {
        star.y = 0;
        star.x = Math.random() * w;
      }
      ctx.fillStyle = `rgba(224, 242, 254, ${star.brightness})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Render Asteroids
    for (const ast of state.asteroids) {
      ctx.save();
      ctx.translate(ast.x, ast.y);
      ctx.rotate(ast.rotation);

      // Shadow / ambient glow
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;

      ctx.beginPath();
      const points = ast.shapePoints;
      const angleStep = (Math.PI * 2) / points.length;
      for (let i = 0; i < points.length; i++) {
        const rad = ast.radius * points[i];
        const a = i * angleStep;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Asteroid crater detail
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ast.radius * 0.25, -ast.radius * 0.2, ast.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-ast.radius * 0.3, ast.radius * 0.25, ast.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 4. Render Energy Crystals
    for (const cry of state.crystals) {
      ctx.save();
      ctx.translate(cry.x, cry.y);

      // Pulsing outer halo
      const haloScale = Math.sin(this.pulseTimer * 1.5) * 3 + cry.radius + 4;
      const crystalGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, haloScale);
      crystalGlow.addColorStop(0, 'rgba(250, 204, 21, 0.8)');
      crystalGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = crystalGlow;
      ctx.beginPath();
      ctx.arc(0, 0, haloScale, 0, Math.PI * 2);
      ctx.fill();

      // Diamond Polygon
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -cry.radius);
      ctx.lineTo(cry.radius * 0.8, 0);
      ctx.lineTo(0, cry.radius);
      ctx.lineTo(-cry.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner gleam
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2, -3, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 5. Render Particle Sparks
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;
    }

    // 6. Render Player Spacecraft
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);

    // Thruster Plume
    const flicker = Math.random() * 8 + 14;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-ship.radius * 0.45, ship.radius * 0.7);
    ctx.lineTo(0, ship.radius * 0.7 + flicker);
    ctx.lineTo(ship.radius * 0.45, ship.radius * 0.7);
    ctx.closePath();
    ctx.fill();

    // Thruster core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-ship.radius * 0.25, ship.radius * 0.7);
    ctx.lineTo(0, ship.radius * 0.7 + flicker * 0.55);
    ctx.lineTo(ship.radius * 0.25, ship.radius * 0.7);
    ctx.closePath();
    ctx.fill();

    // Ship Body (Futuristic Sleek Triangle)
    const isFlashing = ship.invincibleTimer > 0 && Math.floor(ship.invincibleTimer * 12) % 2 === 0;
    if (!isFlashing) {
      // Outer hull
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;

      ctx.beginPath();
      ctx.moveTo(0, -ship.radius * 1.3);
      ctx.lineTo(ship.radius, ship.radius * 0.85);
      ctx.lineTo(ship.radius * 0.35, ship.radius * 0.5);
      ctx.lineTo(0, ship.radius * 0.7);
      ctx.lineTo(-ship.radius * 0.35, ship.radius * 0.5);
      ctx.lineTo(-ship.radius, ship.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Canopy cockpit
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(0, -ship.radius * 0.2, ship.radius * 0.3, ship.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shield Dome when active
    if (ship.shieldActive) {
      const shieldR = ship.radius * 1.65;
      const shieldPulse = Math.sin(this.pulseTimer * 3) * 2;
      const shieldGrad = ctx.createRadialGradient(0, 0, shieldR * 0.6, 0, 0, shieldR + shieldPulse);
      shieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
      shieldGrad.addColorStop(0.85, 'rgba(56, 189, 248, 0.45)');
      shieldGrad.addColorStop(1, 'rgba(186, 230, 253, 0.9)');

      ctx.fillStyle = shieldGrad;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, shieldR + shieldPulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // 7. Heads-Up Display (HUD)
    this.renderHUD(state);

    // 8. Game Over / Victory Modal
    if (state.isGameOver) {
      this.renderGameOver(state);
    } else if (state.isVictory) {
      this.renderVictory(state);
    }
  }

  private renderHUD(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;

    // Top Bar Background
    ctx.fillStyle = 'rgba(5, 8, 22, 0.75)';
    ctx.fillRect(0, 0, w, 54);

    // Score
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${state.score}`, 16, 32);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SCORE', 16, 46);

    // Combo Badge
    if (state.comboMultiplier > 1) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`⚡ x${state.comboMultiplier}`, 120, 32);
    }

    // Lives (Hearts)
    ctx.textAlign = 'center';
    let hearts = '';
    for (let i = 0; i < 3; i++) {
      hearts += i < state.lives ? '❤️ ' : '🖤 ';
    }
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(hearts.trim(), w / 2, 32);

    // Shield Meter (Top Right)
    const barWidth = 90;
    const barHeight = 8;
    const barX = w - barWidth - 20;
    const barY = 24;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    const shieldPct = Math.max(0, state.ship.shieldEnergy / state.ship.maxShieldEnergy);
    ctx.fillStyle = shieldPct > 0.25 ? '#38bdf8' : '#ef4444';
    ctx.fillRect(barX, barY, barWidth * shieldPct, barHeight);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`SHIELD [SPACE]`, w - 20, 18);
  }

  private renderGameOver(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('MISSION FAILED', w / 2, h / 2 - 50);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Final Score: ${state.score}`, w / 2, h / 2 - 10);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Crystals: ${state.crystalsCollected}  |  Near Misses: ${state.nearMissCount}`, w / 2, h / 2 + 20);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Tap or Click to Launch Next Mission 🚀', w / 2, h / 2 + 70);
  }

  private renderVictory(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SECTOR CLEARED! 🌟', w / 2, h / 2 - 50);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Victory Score: ${state.score}`, w / 2, h / 2 - 10);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Tap or Click to Play Again 🚀', w / 2, h / 2 + 65);
  }
}
