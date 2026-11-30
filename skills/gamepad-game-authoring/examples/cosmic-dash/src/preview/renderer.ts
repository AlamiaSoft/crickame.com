import { CosmicState } from '../domain/types';
import { getSectorConfig } from '../domain/rules';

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

    if (state.phase === 'START') {
      this.renderStartScreen(state);
      return;
    }

    // 3. Render Asteroids
    for (const ast of state.asteroids) {
      ctx.save();
      ctx.translate(ast.x, ast.y);
      ctx.rotate(ast.rotation);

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

      const haloScale = Math.sin(this.pulseTimer * 1.5) * 3 + cry.radius + 4;
      const crystalGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, haloScale);
      crystalGlow.addColorStop(0, 'rgba(250, 204, 21, 0.8)');
      crystalGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = crystalGlow;
      ctx.beginPath();
      ctx.arc(0, 0, haloScale, 0, Math.PI * 2);
      ctx.fill();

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

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-ship.radius * 0.25, ship.radius * 0.7);
    ctx.lineTo(0, ship.radius * 0.7 + flicker * 0.55);
    ctx.lineTo(ship.radius * 0.25, ship.radius * 0.7);
    ctx.closePath();
    ctx.fill();

    const isFlashing = ship.invincibleTimer > 0 && Math.floor(ship.invincibleTimer * 12) % 2 === 0;
    if (!isFlashing) {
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

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(0, -ship.radius * 0.2, ship.radius * 0.3, ship.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // 7. Heads-Up Display (HUD) with Sector Progress Track
    this.renderHUD(state);

    // 8. Overlays
    if (state.phase === 'SECTOR_CLEAR') {
      this.renderSectorClear(state);
    } else if (state.phase === 'GAME_OVER') {
      this.renderGameOver(state);
    } else if (state.phase === 'VICTORY') {
      this.renderVictory(state);
    }
  }

  private renderStartScreen(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';

    // GamePad Badge
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('🎮 GAMEPAD.WIN ARCADE', w / 2, h / 2 - 120);

    // Title
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('COSMIC DASH', w / 2, h / 2 - 75);

    // Subtitle
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Dodge asteroids across 5 deep space sectors & escape the void', w / 2, h / 2 - 40);

    // Instructions Box
    ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.fillRect(w / 2 - 200, h / 2 - 15, 400, 75);
    ctx.strokeRect(w / 2 - 200, h / 2 - 15, 400, 75);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('🕹️ Steer: Mouse, Arrow Keys, or Touch Drag', w / 2, h / 2 + 10);
    ctx.fillText('🛡️ Energy Shield: Hold SPACE or Click (vaporizes asteroids)', w / 2, h / 2 + 30);
    ctx.fillText('💎 Crystals: Boost Score & Combo Multiplier (up to 10×)', w / 2, h / 2 + 50);

    if (state.highScore > 0) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`🏆 Personal Best: ${state.highScore.toLocaleString()} pts`, w / 2, h / 2 + 110);
    }

    // Launch Button Callout
    const btnPulse = Math.sin(this.pulseTimer * 2) * 3;
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(w / 2 - 120, h / 2 + 130 - btnPulse / 2, 240, 44 + btnPulse);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(w / 2 - 120, h / 2 + 130 - btnPulse / 2, 240, 44 + btnPulse);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('🚀 LAUNCH MISSION', w / 2, h / 2 + 158);
  }

  private renderHUD(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const sector = getSectorConfig(state.currentSector);

    // Top Bar Background
    ctx.fillStyle = 'rgba(5, 8, 22, 0.85)';
    ctx.fillRect(0, 0, w, 56);

    // Sector Track (Center Top)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`SECTOR ${state.currentSector} / ${state.totalSectors}: ${sector.name.toUpperCase()}`, w / 2, 20);

    // Progress bar for current sector score
    const targetPrev = state.sectorScoreStart;
    const targetCurr = sector.targetScore;
    const sectorProgress = Math.max(0, Math.min(1, (state.score - targetPrev) / (targetCurr - targetPrev)));

    const trackWidth = 140;
    const trackHeight = 5;
    const trackX = w / 2 - trackWidth / 2;
    const trackY = 28;

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(trackX, trackY, trackWidth, trackHeight);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(trackX, trackY, trackWidth * sectorProgress, trackHeight);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.strokeRect(trackX, trackY, trackWidth, trackHeight);

    // Score (Top Left)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${state.score.toLocaleString()}`, 16, 32);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('TOTAL SCORE', 16, 46);

    // Combo Badge
    if (state.comboMultiplier > 1) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`⚡ x${state.comboMultiplier}`, 110, 32);
    }

    // Lives (Hearts)
    let hearts = '';
    for (let i = 0; i < 3; i++) {
      hearts += i < state.lives ? '❤️ ' : '🖤 ';
    }
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(hearts.trim(), w / 2, 48);

    // Shield Meter (Top Right)
    const barWidth = 85;
    const barHeight = 8;
    const barX = w - barWidth - 16;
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
    ctx.fillText(`SHIELD [SPACE]`, w - 16, 18);
  }

  private renderSectorClear(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cleared = getSectorConfig(state.currentSector);
    const nextSector = getSectorConfig(state.currentSector + 1);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`SECTOR ${state.currentSector} OF 5 CLEARED!`, w / 2, h / 2 - 80);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${cleared.name.toUpperCase()} ESCAPED! 🌟`, w / 2, h / 2 - 40);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Total Accumulated Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2);

    ctx.fillStyle = '#22c55e';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`✓ Sector Bonus +500 pts | Hull Repaired (+1 Life) | Shield Recharged`, w / 2, h / 2 + 28);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Next: Sector ${state.currentSector + 1} — ${nextSector.name}`, w / 2, h / 2 + 65);

    // Continue Button
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(w / 2 - 130, h / 2 + 95, 260, 44);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(w / 2 - 130, h / 2 + 95, 260, 44);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CONTINUE TO NEXT SECTOR ⏩', w / 2, h / 2 + 122);
  }

  private renderGameOver(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('MISSION FAILED', w / 2, h / 2 - 60);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Destroyed in Sector ${state.currentSector} / 5 (${getSectorConfig(state.currentSector).name})`, w / 2, h / 2 - 25);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Final Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2 + 10);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Crystals: ${state.crystalsCollected}  |  Near Misses: ${state.nearMissCount}  |  Survival: ${Math.floor(state.elapsedSeconds)}s`, w / 2, h / 2 + 40);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Tap or Click to Restart Mission 🚀', w / 2, h / 2 + 85);
  }

  private renderVictory(state: CosmicState) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('ALL 5 SECTORS CLEARED! 🌟', w / 2, h / 2 - 60);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('HYPERSPACE JUMP SUCCESSFUL — SECTOR SURVIVOR', w / 2, h / 2 - 25);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Grand Victory Score: ${state.score.toLocaleString()} pts`, w / 2, h / 2 + 15);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`Crystals: ${state.crystalsCollected}  |  Near Misses: ${state.nearMissCount}  |  Time: ${Math.floor(state.elapsedSeconds)}s`, w / 2, h / 2 + 45);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Tap or Click to Launch New Mission 🚀', w / 2, h / 2 + 90);
  }
}
