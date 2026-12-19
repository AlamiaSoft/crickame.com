import {
  BELT_START_X,
  BELT_Y,
  DANGER_X,
  RhythmBallRuntime,
  RhythmRenderSnapshot,
  StackBlockRuntime,
  TURRET_X,
  TURRET_Y,
  WORLD_H,
  WORLD_W,
} from './types';

export interface RhythmViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export class RhythmRenderer2D {
  private transform: RhythmViewportTransform = { scale: 1, offsetX: 0, offsetY: 0 };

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
    snap: RhythmRenderSnapshot
  ): void {
    const scale = Math.min(cssW / WORLD_W, cssH / WORLD_H);
    const offsetX = (cssW - WORLD_W * scale) * 0.5;
    const offsetY = (cssH - WORLD_H * scale) * 0.5;
    this.transform = { scale, offsetX, offsetY };

    ctx.save();
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.translate(offsetX + snap.shakeX * scale, offsetY + snap.shakeY * scale);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    this.drawBackdrop(ctx, snap);
    this.drawConveyorBelt(ctx, snap);
    this.drawAimSight(ctx, snap);
    this.drawTurretAndEqualizer(ctx, snap);
    this.drawBlocks(ctx, snap);
    this.drawBalls(ctx, snap);
    this.drawShockRings(ctx, snap);
    this.drawParticles(ctx, snap);
    this.drawGoldCoins(ctx, snap);
    this.drawBeatHighway(ctx, snap);
    this.drawCallouts(ctx, snap);
    this.drawOverlays(ctx, snap);

    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(0.6, '#0d1527');
    bg.addColorStop(1, '#090d18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Beat-reactive ambient stage glow behind conveyor zone
    const pulseBoost = snap.downbeatPulse * 0.1 + snap.beatPulse * 0.04;
    const stageGlow = ctx.createRadialGradient(840, 390, 30, 840, 390, 480);
    if (snap.goldRushActive) {
      stageGlow.addColorStop(0, `rgba(250, 204, 21, ${0.12 + pulseBoost})`);
      stageGlow.addColorStop(0.55, 'rgba(232, 121, 249, 0.05)');
      stageGlow.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      stageGlow.addColorStop(0, `rgba(56, 189, 248, ${0.09 + pulseBoost})`);
      stageGlow.addColorStop(0.55, 'rgba(168, 85, 247, 0.04)');
      stageGlow.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = stageGlow;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle acoustic wall panels & studio floor perspective line
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
    ctx.lineWidth = 1.5;
    for (let x = 80; x < WORLD_W; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, BELT_Y);
      ctx.stroke();
    }

    // Studio acoustic sound-stage lighting truss at top
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 68);
    ctx.lineTo(WORLD_W, 68);
    ctx.stroke();

    // Subtle beat lamps along truss
    for (let i = 0; i < 8; i++) {
      const lx = 140 + i * 145;
      const isDownLamp = snap.beatInBar === 0;
      const alpha = 0.2 + snap.beatPulse * 0.45;
      ctx.fillStyle = snap.goldRushActive
        ? `rgba(250, 204, 21, ${alpha})`
        : isDownLamp
          ? `rgba(250, 204, 21, ${alpha})`
          : `rgba(56, 189, 248, ${alpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(lx, 68, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawConveyorBelt(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    const beltH = 44;
    const x0 = BELT_START_X;
    const w = WORLD_W - x0;

    ctx.save();

    // Support pillars under belt
    ctx.fillStyle = '#111827';
    for (let px = x0 + 90; px < WORLD_W - 40; px += 230) {
      ctx.fillRect(px - 14, BELT_Y + beltH, 28, WORLD_H - (BELT_Y + beltH));
    }

    // Conveyor main chassis
    const bodyGrad = ctx.createLinearGradient(0, BELT_Y, 0, BELT_Y + beltH);
    bodyGrad.addColorStop(0, '#1e293b');
    bodyGrad.addColorStop(0.5, '#0f172a');
    bodyGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(x0 - 18, BELT_Y, w + 32, beltH, 22);
    ctx.fill();

    // Glowing top conveyor rail trim (pulses gold on downbeat / Gold Rush)
    ctx.strokeStyle = snap.goldRushActive
      ? '#facc15'
      : snap.downbeatPulse > 0.3
        ? '#facc15'
        : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x0 - 18, BELT_Y, w + 32, beltH, 22);
    ctx.stroke();

    // Moving belt tread chevrons moving leftward
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.lineWidth = 2;
    const step = 48;
    for (let x = x0 + 24 - snap.beltOffset; x < WORLD_W; x += step) {
      if (x < x0) continue;
      ctx.beginPath();
      ctx.moveTo(x + 8, BELT_Y + 4);
      ctx.lineTo(x, BELT_Y + 9);
      ctx.lineTo(x + 8, BELT_Y + 14);
      ctx.stroke();
    }

    // Illuminated spinning rollers inside conveyor
    for (let rx = x0 + 18; rx < WORLD_W - 10; rx += 74) {
      ctx.fillStyle = '#0b1120';
      ctx.strokeStyle = snap.goldRushActive ? '#f59e0b' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, BELT_Y + beltH * 0.56, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating inner hub spoke
      const rot = -snap.beltOffset * 0.14;
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rx + Math.cos(rot) * -6, BELT_Y + beltH * 0.56 + Math.sin(rot) * -6);
      ctx.lineTo(rx + Math.cos(rot) * 6, BELT_Y + beltH * 0.56 + Math.sin(rot) * 6);
      ctx.stroke();
    }

    // Laser Danger Line on left edge of belt
    const dangerAlpha = 0.35 + snap.dangerFlash * 0.65;
    ctx.strokeStyle = `rgba(244, 63, 94, ${dangerAlpha})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(DANGER_X, BELT_Y - 220);
    ctx.lineTo(DANGER_X, BELT_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = `rgba(244, 63, 94, ${0.65 + snap.dangerFlash * 0.35})`;
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SHIELD LINE', DANGER_X, BELT_Y - 228);

    ctx.restore();
  }

  private drawAimSight(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    const isNearDownbeat =
      (snap.beatInBar === 3 && snap.beatPhase > 0.72) ||
      (snap.beatInBar === 0 && snap.beatPhase < 0.25);

    ctx.save();
    const startX = TURRET_X + Math.cos(snap.aimAngle) * 76;
    const startY = TURRET_Y + Math.sin(snap.aimAngle) * 76;
    const color = isNearDownbeat ? '#facc15' : '#38bdf8';

    for (let i = 0; i < 12; i++) {
      const dist = 26 + i * 38;
      const x = startX + Math.cos(snap.aimAngle) * dist;
      const y = startY + Math.sin(snap.aimAngle) * dist + i * i * 1.15;
      if (y > BELT_Y - 6 || x > WORLD_W - 20) break;
      const frac = 1 - i / 12;
      ctx.globalAlpha = 0.14 + frac * (isNearDownbeat ? 0.68 : 0.42);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + frac * (isNearDownbeat ? 3.2 : 2.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTurretAndEqualizer(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    ctx.save();

    // 1. Subwoofer & Equalizer Console Chassis
    const boxX = 62;
    const boxY = 502;
    const boxW = 216;
    const boxH = 122;

    const consoleGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
    consoleGrad.addColorStop(0, '#1e293b');
    consoleGrad.addColorStop(1, '#0b1120');
    ctx.fillStyle = consoleGrad;
    ctx.strokeStyle = snap.goldRushActive
      ? '#facc15'
      : snap.downbeatPulse > 0.2
        ? '#facc15'
        : '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 14);
    ctx.fill();
    ctx.stroke();

    // Recessed EQ Screen
    const eqX = boxX + 16;
    const eqY = boxY + 16;
    const eqW = boxW - 32;
    const eqH = boxH - 32;
    ctx.fillStyle = '#060911';
    ctx.fillRect(eqX, eqY, eqW, eqH);

    // Live 14-Bar Equalizer
    const bars = snap.eqBars;
    const barGap = 4;
    const barW = (eqW - barGap * (bars.length + 1)) / bars.length;
    for (let i = 0; i < bars.length; i++) {
      const level = bars[i];
      const segments = Math.max(1, Math.round(level * 9));
      const bx = eqX + barGap + i * (barW + barGap);
      for (let s = 0; s < segments; s++) {
        const sy = eqY + eqH - 6 - s * 9;
        ctx.fillStyle =
          s >= 7 ? '#e879f9' : s >= 5 ? '#facc15' : snap.goldRushActive ? '#fbbf24' : '#22d3ee';
        ctx.fillRect(bx, sy, barW, 6.5);
      }
    }

    // 2. Turret Swivel Pedestal
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(TURRET_X - 42, boxY);
    ctx.lineTo(TURRET_X - 24, TURRET_Y + 8);
    ctx.lineTo(TURRET_X + 24, TURRET_Y + 8);
    ctx.lineTo(TURRET_X + 42, boxY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Converging Rhythm Ring around Turret Hub (visual downbeat indicator!)
    const nextBeatCountdown = 1 - snap.beatPhase;
    const nextIsDownbeat = snap.beatInBar === 3;
    const ringRadius = 34 + nextBeatCountdown * 36;
    ctx.strokeStyle = nextIsDownbeat ? '#facc15' : '#38bdf8';
    ctx.globalAlpha = 0.25 + (1 - nextBeatCountdown) * 0.65;
    ctx.lineWidth = nextIsDownbeat ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(TURRET_X, TURRET_Y, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 4. Rotating Turret Barrel with Recoil
    ctx.translate(TURRET_X, TURRET_Y);
    ctx.rotate(snap.aimAngle);
    const kick = -snap.turretRecoil * 14;

    // Main barrel body
    const barrelGrad = ctx.createLinearGradient(0, -22, 0, 22);
    barrelGrad.addColorStop(0, '#64748b');
    barrelGrad.addColorStop(0.45, '#1e293b');
    barrelGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = barrelGrad;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24 + kick, -20, 88, 40, 8);
    ctx.fill();
    ctx.stroke();

    // Glowing energy channel along barrel
    ctx.fillStyle =
      snap.downbeatPulse > 0.25 || nextIsDownbeat ? '#facc15' : '#22d3ee';
    ctx.fillRect(-6 + kick, -4, 58, 8);

    // Heavy muzzle ring
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = snap.downbeatPulse > 0.25 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(54 + kick, -24, 18, 48, 5);
    ctx.fill();
    ctx.stroke();

    // Hub pivot cap
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = snap.goldRushActive ? '#facc15' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 8 + snap.beatPulse * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBlocks(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    const palette: Record<
      StackBlockRuntime['style'],
      { top: string; mid: string; border: string; inner: string }
    > = {
      cyan: { top: '#67e8f9', mid: '#0891b2', border: '#a5f3fc', inner: '#0e7490' },
      amber: { top: '#fcd34d', mid: '#d97706', border: '#fde68a', inner: '#b45309' },
      violet: { top: '#e879f9', mid: '#7e22ce', border: '#f5d0fe', inner: '#581c87' },
      basalt: { top: '#64748b', mid: '#334155', border: '#94a3b8', inner: '#1e293b' },
      armored: { top: '#475569', mid: '#1e293b', border: '#f59e0b', inner: '#0f172a' },
      bass_core: { top: '#fef08a', mid: '#eab308', border: '#fef9c3', inner: '#a16207' },
    };

    for (const b of snap.blocks) {
      if (b.destroyed) continue;
      const p = palette[b.style];
      const hw = b.w * 0.5;
      const hh = b.h * 0.5;
      const beatBob = b.onBelt ? -snap.downbeatPulse * 2.2 : 0;

      ctx.save();
      ctx.translate(b.x, b.y + beatBob);
      ctx.rotate(b.angle);

      const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
      grad.addColorStop(0, p.top);
      grad.addColorStop(0.55, p.mid);
      grad.addColorStop(1, p.inner);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(-hw, -hh, b.w, b.h, 5);
      ctx.fill();

      // Inner bevel highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-hw + 3, -hh + 3, b.w - 6, 4);

      // Armored ◆ titanium plating: corner bolts + glowing gold downbeat diamond emblem
      if (b.style === 'armored') {
        // Diagonal subtle armor ribbing
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.2)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-hw + 5, -hh + 5, b.w - 10, b.h - 10);

        // Corner titanium rivets
        ctx.fillStyle = '#cbd5e1';
        const rx = Math.max(4, hw - 7);
        const ry = Math.max(4, hh - 7);
        [
          [-rx, -ry],
          [rx, -ry],
          [-rx, ry],
          [rx, ry],
        ].forEach(([cx, cy]) => {
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Gold Downbeat Diamond ◆ crest in center
        const dSize = Math.min(hw, hh) * 0.52;
        ctx.fillStyle = snap.downbeatPulse > 0.25 ? '#fef08a' : '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(0, -dSize);
        ctx.lineTo(dSize * 0.82, 0);
        ctx.lineTo(0, dSize);
        ctx.lineTo(-dSize * 0.82, 0);
        ctx.closePath();
        ctx.fill();

        // Damage crack if chipped by a synced hit
        if (b.hp < b.maxHp * 0.72) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-hw * 0.55, -hh * 0.35);
          ctx.lineTo(0, 0);
          ctx.lineTo(hw * 0.45, hh * 0.4);
          ctx.stroke();
        }
      }

      // Bass Core geometric emblem
      if (b.style === 'bass_core') {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(hw, hh) * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(hw, hh) * (0.28 + snap.beatPulse * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp border (flashes electric gold/cyan on shockwave hit)
      ctx.strokeStyle =
        b.shockGlow > 0.1 ? '#fef08a' : snap.goldRushActive && b.toppled ? '#facc15' : p.border;
      ctx.lineWidth = b.shockGlow > 0.1 ? 3 : b.style === 'armored' ? 2.2 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-hw + 0.8, -hh + 0.8, b.w - 1.6, b.h - 1.6, 5);
      ctx.stroke();

      if (b.hitFlash > 0.05) {
        ctx.fillStyle = `rgba(255, 255, 255, ${b.hitFlash * 0.55})`;
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, b.w, b.h, 5);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawBalls(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    for (const ball of snap.balls) {
      if (!ball.active) continue;
      this.drawBallTrail(ctx, ball);

      ctx.save();
      ctx.translate(ball.x, ball.y);

      if (ball.kind === 'shockwave') {
        // Super-heavy golden-magenta Downbeat Shockwave Wrecking Ball!
        const aura = ctx.createRadialGradient(0, 0, ball.radius * 0.4, 0, 0, ball.radius * 1.9);
        aura.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        aura.addColorStop(0.55, 'rgba(232, 121, 249, 0.3)');
        aura.addColorStop(1, 'rgba(232, 121, 249, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, ball.radius * 1.9, 0, Math.PI * 2);
        ctx.fill();

        const grad = ctx.createRadialGradient(-7, -7, 4, 0, 0, ball.radius);
        grad.addColorStop(0, '#fef9c3');
        grad.addColorStop(0.5, '#facc15');
        grad.addColorStop(0.82, '#e879f9');
        grad.addColorStop(1, '#86198f');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (ball.kind === 'synced') {
        const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, ball.radius);
        grad.addColorStop(0, '#f0f9ff');
        grad.addColorStop(0.5, '#38bdf8');
        grad.addColorStop(1, '#0369a1');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Light auto-pulse rhythm pellet
        const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, ball.radius);
        grad.addColorStop(0, '#f0f9ff');
        grad.addColorStop(0.55, '#38bdf8');
        grad.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawBallTrail(ctx: CanvasRenderingContext2D, ball: RhythmBallRuntime): void {
    if (ball.trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const a = ball.trail[i - 1];
      const b = ball.trail[i];
      const frac = i / ball.trail.length;
      ctx.strokeStyle =
        ball.kind === 'shockwave'
          ? i % 2 === 0
            ? '#facc15'
            : '#e879f9'
          : ball.kind === 'synced'
            ? '#38bdf8'
            : '#64748b';
      ctx.globalAlpha = frac * (ball.kind === 'shockwave' ? 0.72 : 0.45);
      ctx.lineWidth = Math.max(2, frac * ball.radius * 1.15);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawShockRings(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    for (const sr of snap.shockRings) {
      if (sr.delay > 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, sr.alpha);
      ctx.strokeStyle = sr.color;
      ctx.lineWidth = sr.lineWidth;
      ctx.beginPath();
      ctx.arc(sr.x, sr.y, Math.max(2, sr.radius), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    for (const pt of snap.particles) {
      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size * 0.5, -pt.size * 0.35, pt.size, pt.size * 0.7);
      ctx.restore();
    }
  }

  private drawGoldCoins(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    for (const c of snap.coins) {
      const widthScale = Math.max(0.22, Math.abs(Math.cos(c.spin)));
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(widthScale, 1);

      // Outer gold coin rim
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      // Bright gold face
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      ctx.fill();

      // Embossed center diamond
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, 5);
      ctx.lineTo(-4, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Clean bottom Rhythm Beat Highway so players can visually time Beat 1 Downbeats
   * and Beats 2–4 synced hits with effortless precision!
   */
  private drawBeatHighway(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    const laneY = 674;
    const centerX = WORLD_W * 0.54;
    const halfSpan = 290;

    ctx.save();

    // Subtle track bar
    ctx.fillStyle = 'rgba(11, 17, 32, 0.88)';
    ctx.strokeStyle = snap.goldRushActive
      ? 'rgba(250, 204, 21, 0.55)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(centerX - halfSpan, laneY - 22, halfSpan * 2, 44, 12);
    ctx.fill();
    ctx.stroke();

    // Center target strike zone
    const isDownbeatNow =
      (snap.beatInBar === 3 && snap.beatPhase > 0.78) ||
      (snap.beatInBar === 0 && snap.beatPhase < 0.22);
    ctx.fillStyle = isDownbeatNow
      ? 'rgba(250, 204, 21, 0.25)'
      : 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = isDownbeatNow ? '#facc15' : '#38bdf8';
    ctx.lineWidth = isDownbeatNow ? 3 : 2;
    ctx.beginPath();
    ctx.arc(centerX, laneY, 15 + snap.beatPulse * 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Incoming mirrored beat markers gliding inward from left & right toward centerX
    // We show upcoming beats offset = 0, 1, 2, 3 relative to current beat
    const beatsVisible = 2.6;
    for (let offset = 0; offset <= 3; offset++) {
      const distInBeats = offset - snap.beatPhase;
      if (distInBeats < -0.15 || distInBeats > beatsVisible) continue;
      const frac = Math.max(0, distInBeats / beatsVisible);
      const dx = frac * (halfSpan - 26);
      const beatNum = (snap.beatInBar + offset) % 4;
      const isDownbeat = beatNum === 0;
      const alpha = Math.min(1, (1 - frac) * 1.45);

      [-1, 1].forEach((dir) => {
        const mx = centerX + dir * dx;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(mx, laneY);
        if (isDownbeat) {
          // Prominent Gold Diamond for Beat 1 DOWNBEAT (Shockwave Ball!)
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -13);
          ctx.lineTo(10, 0);
          ctx.lineTo(0, 13);
          ctx.lineTo(-10, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Clean cyan vertical pulse bar for Beats 2, 3, 4
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(-3.5, -10, 7, 20, 3);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    // Crisp side legend labels inside highway
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('◆ GOLD = DOWNBEAT SHOCKWAVE', centerX - halfSpan + 14, laneY - 32);
    ctx.textAlign = 'right';
    ctx.fillText('CLICK / SPACE ON BEAT', centerX + halfSpan - 14, laneY - 32);

    ctx.restore();
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    for (const c of snap.callouts) {
      const p = c.age / c.maxAge;
      const alpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const size = Math.round(19 * c.scale);
      ctx.font = `800 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(7, 10, 18, 0.9)';
      ctx.strokeText(c.text, c.x, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, c.x, c.y);

      if (c.subtext) {
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.strokeText(c.subtext, c.x, c.y + size * 0.8);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(c.subtext, c.x, c.y + size * 0.8);
      }
      ctx.restore();
    }
  }

  private drawOverlays(ctx: CanvasRenderingContext2D, snap: RhythmRenderSnapshot): void {
    if (snap.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = snap.flashAlpha;
      ctx.fillStyle = snap.flashColor;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    if (snap.dangerFlash > 0.05) {
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${snap.dangerFlash * 0.7})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, WORLD_W - 10, WORLD_H - 10);
      ctx.restore();
    }

    if (snap.goldRushActive) {
      ctx.save();
      const pulse = 0.4 + snap.beatPulse * 0.45;
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, WORLD_W - 6, WORLD_H - 6);
      ctx.restore();
    }
  }
}
