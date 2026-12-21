/**
 * GAMEPAD.win — Interactive 3-Second Playable House Ad Micro-Demos
 *
 * Lightweight zero-dependency Canvas 2D mini-experiences rendered inside
 * GamePad's first-party house ads so players can actually feel another
 * platform game instead of reading a static text banner.
 */

export type PlayableDemoId = 'melashot' | 'orbit-snap' | 'brickit' | 'woodland-trail';

export interface PlayableDemoHandle {
  destroy: () => void;
}

export function mountPlayableHouseAd(
  canvas: HTMLCanvasElement,
  demoId: PlayableDemoId,
  onProgress?: (label: string, completed: boolean) => void
): PlayableDemoHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { destroy: () => {} };

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 360;
  const h = 196;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
  canvas.style.aspectRatio = `${w} / ${h}`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let rafId = 0;
  let destroyed = false;
  let last = performance.now();
  let t = 0;

  interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    life: number;
  }
  const particles: Particle[] = [];
  const spawnBurst = (x: number, y: number, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 85;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 20, color, life: 0.65 });
    }
  };
  const stepParticles = (dt: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  };
  const drawParticles = () => {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.65);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // --- Demo 1: MelaShot (Pop 3 Balloons) ---
  const balloons = [
    { x: 92, y: 100, r: 22, color: '#FB7185', popped: false, phase: 0 },
    { x: 182, y: 84, r: 24, color: '#FBBF24', popped: false, phase: 1.7 },
    { x: 268, y: 106, r: 22, color: '#38BDF8', popped: false, phase: 3.1 },
  ];
  let popped = 0;
  let pointerX = w * 0.5;
  let pointerY = h * 0.5;

  // --- Demo 2: Orbit Snap (Tap to jump planets) ---
  let orbAngle = 0;
  let jumping = false;
  let orbX = 95;
  let orbY = 104;
  let orbVx = 0;
  let orbVy = 0;
  let landed = false;

  // --- Demo 3: BrickIt (Drag paddle, smash glowing bricks) ---
  let padX = w * 0.5;
  let ballX = w * 0.5;
  let ballY = 132;
  let ballVx = 128;
  let ballVy = -148;
  const bricks = Array.from({ length: 10 }, (_, i) => ({
    x: 24 + (i % 5) * 64,
    y: 26 + Math.floor(i / 5) * 24,
    bw: 56,
    bh: 16,
    alive: true,
    color: i % 2 === 0 ? '#22D3EE' : '#A855F7',
  }));
  let smashed = 0;

  // --- Demo 4: Woodland Trail (Tap to hop & grab 3 acorns) ---
  let heroY = 136;
  let heroVy = 0;
  let scrollX = 0;
  const acorns = [
    { x: 170, y: 102, got: false },
    { x: 280, y: 82, got: false },
    { x: 390, y: 102, got: false },
  ];
  let gotCount = 0;

  const toLocal = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * w,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * h,
    };
  };

  const onMove = (e: PointerEvent) => {
    const pt = toLocal(e);
    pointerX = pt.x;
    pointerY = pt.y;
    if (demoId === 'brickit') {
      padX = Math.max(38, Math.min(w - 38, pt.x));
    }
  };

  const onDown = (e: PointerEvent) => {
    const pt = toLocal(e);
    pointerX = pt.x;
    pointerY = pt.y;

    if (demoId === 'melashot') {
      for (const b of balloons) {
        if (!b.popped) {
          const by = b.y + Math.sin(t * 2.6 + b.phase) * 9;
          if (Math.hypot(pt.x - b.x, pt.y - by) <= b.r + 14) {
            b.popped = true;
            popped += 1;
            spawnBurst(b.x, by, b.color, 14);
            onProgress?.(`${popped}/3 balloons`, popped >= 3);
            if (popped >= 3) {
              window.setTimeout(() => {
                if (destroyed) return;
                popped = 0;
                balloons.forEach((bl) => { bl.popped = false; });
              }, 900);
            }
            break;
          }
        }
      }
      spawnBurst(pt.x, pt.y, '#FDE047', 5);
    } else if (demoId === 'orbit-snap') {
      if (!jumping && !landed) {
        jumping = true;
        orbVx = Math.cos(orbAngle) * 240;
        orbVy = Math.sin(orbAngle) * 240;
        spawnBurst(orbX, orbY, '#38BDF8', 8);
      } else if (landed) {
        landed = false;
        jumping = false;
      }
    } else if (demoId === 'woodland-trail') {
      if (heroY >= 134) {
        heroVy = -265;
        spawnBurst(78, heroY + 10, '#FDE68A', 6);
      }
    }
  };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);

  const render = (now: number) => {
    if (destroyed) return;
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    t += dt;
    stepParticles(dt);

    if (demoId === 'melashot') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#3B1D5A');
      g.addColorStop(1, '#1A0D2E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#B47840';
      ctx.fillRect(28, 16, w - 56, h - 32);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 16, w - 56, h - 32);

      for (const b of balloons) {
        if (b.popped) continue;
        const by = b.y + Math.sin(t * 2.6 + b.phase) * 9;
        ctx.strokeStyle = '#FFF7ED';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(b.x, by + b.r);
        ctx.lineTo(b.x, h - 18);
        ctx.stroke();

        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(b.x, by, b.r * 0.88, b.r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(b.x - 6, by - 7, 5, 8, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crosshair
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
    } else if (demoId === 'orbit-snap') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#04081B');
      g.addColorStop(1, '#171E47');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.arc((i * 73) % w, (i * 41) % h, i % 3 === 0 ? 1.5 : 1, 0, Math.PI * 2);
        ctx.fill();
      }

      const p1x = 95, p1y = 104, p1r = 22;
      const p2x = 262, p2y = 92, p2r = 28;
      // Orbit ring
      ctx.strokeStyle = 'rgba(56,189,248,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p1x, p1y, 44, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(p1x, p1y, p1r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(p2x, p2y, p2r, 0, Math.PI * 2);
      ctx.fill();

      if (!jumping && !landed) {
        orbAngle += dt * 2.5;
        orbX = p1x + Math.cos(orbAngle) * 44;
        orbY = p1y + Math.sin(orbAngle) * 44;
      } else if (jumping) {
        orbX += orbVx * dt;
        orbY += orbVy * dt;
        if (Math.hypot(orbX - p2x, orbY - p2y) <= p2r + 10) {
          jumping = false;
          landed = true;
          spawnBurst(p2x, p2y, '#FDE047', 16);
          onProgress?.('Landed! Nice jump', true);
        } else if (orbX < -10 || orbX > w + 10 || orbY < -10 || orbY > h + 10) {
          jumping = false;
        }
      }

      ctx.fillStyle = landed ? '#22E58B' : '#FDE047';
      ctx.beginPath();
      ctx.arc(orbX, orbY, 7.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (demoId === 'brickit') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#071128');
      g.addColorStop(1, '#0B1A3D');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ballX += ballVx * dt;
      ballY += ballVy * dt;
      if (ballX < 8 || ballX > w - 8) ballVx = -ballVx;
      if (ballY < 8) ballVy = Math.abs(ballVy);
      if (ballY > 164 && Math.abs(ballX - padX) < 42 && ballVy > 0) {
        ballVy = -Math.abs(ballVy);
        ballVx += (ballX - padX) * 2.1;
        spawnBurst(ballX, 168, '#38BDF8', 5);
      }
      if (ballY > h + 10) {
        ballX = padX;
        ballY = 132;
        ballVy = -148;
      }

      for (const b of bricks) {
        if (!b.alive) continue;
        if (ballX > b.x && ballX < b.x + b.bw && ballY > b.y && ballY < b.y + b.bh) {
          b.alive = false;
          ballVy = -ballVy;
          smashed += 1;
          spawnBurst(b.x + b.bw * 0.5, b.y + b.bh * 0.5, b.color, 10);
          onProgress?.(`${smashed}/10 bricks`, smashed >= 3);
        } else {
          ctx.fillStyle = b.color;
          ctx.fillRect(b.x, b.y, b.bw, b.bh);
        }
      }

      ctx.fillStyle = '#08BCEB';
      ctx.fillRect(padX - 36, 168, 72, 10);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#55B4E6');
      g.addColorStop(1, '#BDE9C5');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#4B8E4C';
      ctx.fillRect(0, 152, w, h - 152);
      ctx.fillStyle = '#82522B';
      ctx.fillRect(0, 162, w, h - 162);

      scrollX = (scrollX + dt * 95) % 420;
      heroVy += 680 * dt;
      heroY = Math.min(136, heroY + heroVy * dt);
      if (heroY >= 136) heroVy = 0;

      for (const ac of acorns) {
        const ax = (ac.x - scrollX + 420) % 420 - 30;
        if (!ac.got && Math.hypot(ax - 78, ac.y - heroY) < 28) {
          ac.got = true;
          gotCount += 1;
          spawnBurst(ax, ac.y, '#FBBF24', 10);
          onProgress?.(`${gotCount}/3 acorns`, gotCount >= 3);
        }
        if (!ac.got) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(ax, ac.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#78350F';
          ctx.fillRect(ax - 7, ac.y - 9, 14, 5);
        }
      }

      // Hopping woodland critter
      ctx.fillStyle = '#EA580C';
      ctx.beginPath();
      ctx.arc(78, heroY, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(84, heroY - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    drawParticles();
    rafId = requestAnimationFrame(render);
  };

  rafId = requestAnimationFrame(render);
  return {
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    },
  };
}
