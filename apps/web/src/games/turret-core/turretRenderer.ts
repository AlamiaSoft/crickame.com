import { drawBonusModeCanvasFx } from '../arcade-pack/bonusMode';
import type {
  ActiveBoss,
  BeamEffect,
  BlastEffect,
  CloudOrStar,
  EnemyProjectile,
  FloatingCallout,
  InteractiveHazard,
  SupplyCrate,
  TurretParticle,
  TurretShell,
  TurretTarget,
  WeaponBuff,
  WorldPack,
} from './types';

export interface TurretRenderData {
  world: WorldPack;
  paletteTint?: string;
  targets: TurretTarget[];
  enemyProjectiles: EnemyProjectile[];
  hazards: InteractiveHazard[];
  boss: ActiveBoss | null;
  shells: TurretShell[];
  beams: BeamEffect[];
  crates: SupplyCrate[];
  blasts: BlastEffect[];
  particles: TurretParticle[];
  callouts: FloatingCallout[];
  skyProps: CloudOrStar[];
  turretAngle: number;
  aimSightActive: boolean;
  recoilLeft: number;
  recoilRight: number;
  muzzleFlash: number;
  muzzleSide: -1 | 1;
  parallaxX: number;
  ammo: number;
  maxAmmo: number;
  ammoReloadProgress: number;
  feverActive: boolean;
  bonusActive: boolean;
  bonusCelebrationPulse: number;
  bonusOriginX: number;
  bonusOriginY: number;
  activeWeapon: WeaponBuff;
  towerFlash: number;
  shakeX: number;
  shakeY: number;
  time: number;
}

export function getTurretAnchor(width: number, height: number): { x: number; y: number } {
  return {
    x: width * 0.5,
    y: height - Math.max(54, Math.min(80, height * 0.09)),
  };
}

export function getUiScale(width: number, height: number): number {
  return Math.max(0.84, Math.min(1.22, Math.min(width, height) / 480));
}

export function renderTurretFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  data: TurretRenderData
) {
  const {
    world,
    paletteTint,
    targets,
    enemyProjectiles,
    hazards,
    boss,
    shells,
    beams,
    crates,
    blasts,
    particles,
    callouts,
    skyProps,
    turretAngle,
    aimSightActive,
    recoilLeft,
    recoilRight,
    muzzleFlash,
    muzzleSide,
    parallaxX,
    ammo,
    maxAmmo,
    ammoReloadProgress,
    feverActive,
    bonusActive,
    bonusCelebrationPulse,
    bonusOriginX,
    bonusOriginY,
    activeWeapon,
    towerFlash,
    shakeX,
    shakeY,
    time,
  } = data;

  const uiScale = getUiScale(width, height);
  const turret = getTurretAnchor(width, height);
  const theme = world.rendererTheme;
  const isOrbital = theme.preset === 'orbital_starfall';

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. World-Themed 2.5D Parallax Backdrop (custom hook first, preset fallback)
  if (theme.drawBackdrop) {
    theme.drawBackdrop(ctx, width, height, skyProps, parallaxX, feverActive, time);
  } else if (isOrbital) {
    drawOrbitalBackdrop(ctx, width, height, skyProps, parallaxX, feverActive, time);
  } else {
    drawAlpineBackdrop(ctx, width, height, skyProps, parallaxX, feverActive);
  }

  // Optional chapter atmospheric tint wash
  if (paletteTint && !feverActive) {
    ctx.fillStyle = paletteTint;
    ctx.fillRect(-20, -20, width + 40, height + 40);
  }

  // 1b. Subtle Laser Sightline along turret barrel when tracking/aiming
  if (aimSightActive) {
    drawAimSightline(ctx, width, height, turret, turretAngle, activeWeapon, feverActive, isOrbital, uiScale);
  }

  // 2. Interactive Sky Hazards (Storm Clouds / EMP Relays)
  for (const hz of hazards) {
    drawHazard(ctx, hz, width, height, uiScale, time);
  }

  // 3. Multi-Part Boss (Stage 5 Mid-Boss & Stage 8 Apex Boss)
  if (boss && !boss.defeated) {
    drawBoss(ctx, boss, width, height, uiScale, time);
  }

  // 4. Supply Crates
  for (const crate of crates) {
    if (!theme.drawSupplyCrate?.(ctx, crate, width, height, uiScale, time)) {
      drawSupplyCrate(ctx, crate, width, height, uiScale, isOrbital, time);
    }
  }

  // 5. Depth-Sorted Targets (Far -> Near)
  const sortedTargets = [...targets].sort((a, b) => a.depth - b.depth);
  for (const t of sortedTargets) {
    if (theme.drawTarget?.(ctx, t, width, height, uiScale, turret, time)) continue;
    if (isOrbital) {
      drawOrbitalTarget(ctx, t, width, height, uiScale, turret, time);
    } else {
      drawSkyburstTarget(ctx, t, width, height, uiScale, turret, time);
    }
  }

  // 5b. Interceptable Enemy Counter-Fire (Bombs, Plasma Bolts, Boss Missiles)
  for (const ep of enemyProjectiles) {
    drawEnemyProjectile(ctx, ep, uiScale, time);
  }

  // 6. Active Ballistic Shells & Beams (Rail / Chain Lightning)
  for (const sh of shells) {
    if (!theme.drawShell?.(ctx, sh, uiScale)) {
      drawShell(ctx, sh, uiScale, isOrbital);
    }
  }
  for (const bm of beams) {
    drawBeam(ctx, bm, uiScale);
  }

  // 7. Impact Blasts & Explosions
  for (const bl of blasts) {
    drawBlast(ctx, bl, uiScale);
  }

  // 8. Particles
  for (const p of particles) {
    drawParticle(ctx, p);
  }

  // 9. Foreground 2.5D Bastion & Rotating Twin-Barrel Turret
  if (
    !theme.drawTurret?.(
      ctx,
      width,
      height,
      turret,
      turretAngle,
      recoilLeft,
      recoilRight,
      muzzleFlash,
      muzzleSide,
      ammo,
      maxAmmo,
      ammoReloadProgress,
      feverActive,
      activeWeapon,
      towerFlash,
      uiScale
    )
  ) {
    drawBastionAndTurret(
      ctx,
      width,
      height,
      turret,
      turretAngle,
      recoilLeft,
      recoilRight,
      muzzleFlash,
      muzzleSide,
      ammo,
      maxAmmo,
      ammoReloadProgress,
      feverActive,
      activeWeapon,
      towerFlash,
      isOrbital,
      uiScale
    );
  }

  // 9b. Reusable Bonus Mode celebration shockwave & subtle gold-emerald edge rim glow
  drawBonusModeCanvasFx(ctx, width, height, {
    active: bonusActive,
    celebrationPulse: bonusCelebrationPulse,
    time,
    originX: bonusOriginX || width * 0.5,
    originY: bonusOriginY || height * 0.35,
  });

  // 10. Floating Combat Callouts
  for (const lbl of callouts) {
    const prog = 1 - lbl.life / lbl.maxLife;
    const alpha = prog < 0.72 ? 1 : (1 - prog) / 0.28;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const fs = Math.round(15 * lbl.scale * uiScale);
    ctx.font = `800 ${fs}px 'Outfit', sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = 'rgba(11, 17, 32, 0.92)';
    ctx.strokeText(lbl.text, lbl.x, lbl.y);
    ctx.fillStyle = lbl.color;
    ctx.fillText(lbl.text, lbl.x, lbl.y);
    ctx.restore();
  }

  ctx.restore();
}

function drawAlpineBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clouds: CloudOrStar[],
  parallaxX: number,
  feverActive: boolean
) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (feverActive) {
    skyGrad.addColorStop(0, '#1E1B4B');
    skyGrad.addColorStop(0.42, '#7C2D12');
    skyGrad.addColorStop(0.76, '#D97706');
    skyGrad.addColorStop(1, '#FDE68A');
  } else {
    skyGrad.addColorStop(0, '#0F1C36');
    skyGrad.addColorStop(0.38, '#1E3A5F');
    skyGrad.addColorStop(0.72, '#3B5C7A');
    skyGrad.addColorStop(0.92, '#B46945');
    skyGrad.addColorStop(1, '#E09F67');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Warm setting sun
  const sunX = width * 0.5 - parallaxX * 14;
  const sunY = height * 0.78;
  const sunR = Math.min(width, height) * (feverActive ? 0.23 : 0.17);
  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, sunR * 2.2);
  sunGlow.addColorStop(0, feverActive ? 'rgba(254, 240, 138, 0.75)' : 'rgba(253, 186, 116, 0.55)');
  sunGlow.addColorStop(0.5, 'rgba(249, 115, 22, 0.18)');
  sunGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = feverActive ? 'rgba(254, 249, 195, 0.9)' : 'rgba(254, 215, 170, 0.78)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.65, 0, Math.PI * 2);
  ctx.fill();

  for (const c of clouds) {
    if (c.depth < 0.75) drawCloud(ctx, c, width, height, parallaxX);
  }
  drawMountainRidge(ctx, width, height, 0.78, 0.11, parallaxX * 16, '#1E2D45', 1.2);
  drawMountainRidge(ctx, width, height, 0.84, 0.09, parallaxX * 28, '#162236', 2.4);
  for (const c of clouds) {
    if (c.depth >= 0.75) drawCloud(ctx, c, width, height, parallaxX);
  }
  drawMountainRidge(ctx, width, height, 0.9, 0.075, parallaxX * 42, '#101929', 3.9);
}

function drawOrbitalBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stars: CloudOrStar[],
  parallaxX: number,
  feverActive: boolean,
  time: number
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (feverActive) {
    grad.addColorStop(0, '#090D24');
    grad.addColorStop(0.48, '#1E1B4B');
    grad.addColorStop(0.82, '#0E7490');
    grad.addColorStop(1, '#38BDF8');
  } else {
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.45, '#0B132B');
    grad.addColorStop(0.78, '#13264A');
    grad.addColorStop(1, '#1E3A5F');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  // Subtle starfield with parallax depth
  for (const st of stars) {
    const sx = st.x * width - parallaxX * 22 * st.depth;
    const sy = st.y * height;
    const twinkle = 0.65 + 0.35 * Math.sin(time * 3 + st.x * 20);
    ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(0.85, st.alpha * 3.5 * twinkle)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, st.depth * 1.9), 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant ringed moon silhouette
  const moonX = width * 0.78 - parallaxX * 16;
  const moonY = height * 0.24;
  const moonR = Math.min(width, height) * 0.085;
  ctx.save();
  ctx.fillStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(moonX, moonY, moonR * 1.9, moonR * 0.45, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Curved glowing planetary atmospheric limb along lower horizon
  const planetR = Math.max(width, height) * 1.25;
  const planetCx = width * 0.5 - parallaxX * 24;
  const planetCy = height * 0.85 + planetR;

  const atmoGlow = ctx.createRadialGradient(
    planetCx,
    planetCy,
    planetR * 0.97,
    planetCx,
    planetCy,
    planetR * 1.045
  );
  atmoGlow.addColorStop(0, feverActive ? 'rgba(250, 204, 21, 0.5)' : 'rgba(56, 189, 248, 0.45)');
  atmoGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
  atmoGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = atmoGlow;
  ctx.beginPath();
  ctx.arc(planetCx, planetCy, planetR * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(planetCx, planetCy, planetR, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  c: CloudOrStar,
  width: number,
  height: number,
  parallaxX: number
) {
  const cx = c.x * width - parallaxX * 26 * c.depth;
  const cy = c.y * height;
  const rx = c.w * width * 0.5;
  const ry = c.h * height * 0.5;
  ctx.save();
  ctx.fillStyle = `rgba(248, 250, 252, ${c.alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.ellipse(cx - rx * 0.45, cy + ry * 0.18, rx * 0.65, ry * 0.7, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + rx * 0.48, cy + ry * 0.14, rx * 0.6, ry * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMountainRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  baseYRatio: number,
  ampRatio: number,
  shiftX: number,
  color: string,
  seed: number
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, height + 20);
  const steps = 16;
  for (let i = -1; i <= steps + 1; i++) {
    const t = i / steps;
    const x = t * width - shiftX;
    const ridge =
      Math.sin(t * 7.2 + seed) * 0.55 +
      Math.cos(t * 14.5 + seed * 2.1) * 0.28 +
      Math.sin(t * 3.1 - seed) * 0.3;
    const y = height * baseYRatio - ridge * height * ampRatio;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width + 40, height + 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHazard(
  ctx: CanvasRenderingContext2D,
  hz: InteractiveHazard,
  width: number,
  height: number,
  uiScale: number,
  time: number
) {
  const sx = hz.x * width;
  const sy = hz.y * height;
  const s = uiScale;
  const pulse = 0.7 + 0.3 * Math.sin(time * 9 + hz.chargePhase);

  ctx.save();
  ctx.translate(sx, sy);

  if (hz.kind === 'storm_cloud') {
    // Charged dark thundercloud with crackling cyan-gold lightning glyph
    const glow = ctx.createRadialGradient(0, 0, 8 * s, 0, 0, 44 * s);
    glow.addColorStop(0, `rgba(56, 189, 248, ${0.32 * pulse})`);
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(-16 * s, 3 * s, 15 * s, 0, Math.PI * 2);
    ctx.arc(0, -6 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(17 * s, 3 * s, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lightning bolt icon inside cloud (clear tap affordance!)
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(2 * s, -14 * s);
    ctx.lineTo(-7 * s, 1 * s);
    ctx.lineTo(0, 1 * s);
    ctx.lineTo(-3 * s, 14 * s);
    ctx.lineTo(8 * s, -2 * s);
    ctx.lineTo(1 * s, -2 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    // Orbital EMP Relay Satellite
    const glow = ctx.createRadialGradient(0, 0, 6 * s, 0, 0, 40 * s);
    glow.addColorStop(0, `rgba(129, 140, 248, ${0.42 * pulse})`);
    glow.addColorStop(1, 'rgba(129, 140, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 40 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(time * 0.9);
    ctx.strokeStyle = '#818CF8';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 20 * s, 0, Math.PI * 2);
    ctx.stroke();

    // Solar panels
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-30 * s, -5 * s, 12 * s, 10 * s);
    ctx.fillRect(18 * s, -5 * s, 12 * s, 10 * s);

    // Core orb
    ctx.fillStyle = '#E0E7FF';
    ctx.beginPath();
    ctx.arc(0, 0, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: ActiveBoss,
  width: number,
  height: number,
  uiScale: number,
  time: number
) {
  const bx = boss.x * width;
  const by = boss.y * height;
  const s = uiScale;

  ctx.save();
  ctx.translate(bx, by);

  if (boss.enraged) {
    const auraR = (118 + Math.sin(time * 12) * 8) * s;
    const aura = ctx.createRadialGradient(0, 0, 28 * s, 0, 0, auraR);
    aura.addColorStop(0, 'rgba(239, 68, 68, 0.36)');
    aura.addColorStop(0.65, 'rgba(249, 115, 22, 0.16)');
    aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (boss.blueprint.kind === 'dreadnought') {
    // Massive 2.5D Iron Dreadnought Sky Zeppelin
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.ellipse(0, -14 * s, 106 * s, 38 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Armored plating ribs & vermilion trim
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(-98 * s, -14 * s);
    ctx.lineTo(98 * s, -14 * s);
    ctx.stroke();

    // Tail stabilizers
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(-88 * s, -22 * s);
    ctx.lineTo(-118 * s, -44 * s);
    ctx.lineTo(-112 * s, -12 * s);
    ctx.closePath();
    ctx.fill();

    // Gondola underbelly
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(-42 * s, 18 * s, 84 * s, 20 * s, 6 * s);
    ctx.fill();
    ctx.stroke();
  } else {
    // Rotating Mothership Core Saucer
    const hover = Math.sin(time * 3.5) * 4 * s;
    ctx.translate(0, hover);

    // Outer saucer ring
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, 108 * s, 30 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Upper bridge dome
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, -10 * s, 44 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Draw Individually Targetable Boss Weakpoint Parts!
  for (const part of boss.parts) {
    const px = part.offsetX * s;
    const py = part.offsetY * s;
    if (part.destroyed) {
      // Smoking charred crater
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.beginPath();
      ctx.arc(px, py, 12 * s, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const pulse = 1 + Math.sin(time * 8) * 0.08;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(pulse, pulse);

    // Targetable glowing core ring
    ctx.fillStyle = part.flashTimer > 0 ? '#FFFFFF' : '#F97316';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 15 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crosshair notches on weakpoint
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, 0);
    ctx.lineTo(6 * s, 0);
    ctx.moveTo(0, -6 * s);
    ctx.lineTo(0, 6 * s);
    ctx.stroke();
    ctx.restore();

    // Individual Part HP bar
    const bw = 34 * s;
    const bh = 4.5 * s;
    const ratio = Math.max(0, part.hp / part.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(px - bw * 0.5, py + 19 * s, bw, bh);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px - bw * 0.5 + 1, py + 19 * s + 1, Math.max(0, (bw - 2) * ratio), bh - 2);
  }

  ctx.restore();
}

function drawSupplyCrate(
  ctx: CanvasRenderingContext2D,
  crate: SupplyCrate,
  width: number,
  height: number,
  uiScale: number,
  isOrbital: boolean,
  time: number
) {
  const sx = crate.x * width;
  const sy = crate.y * height;
  const sway = Math.sin(time * 2.8 + crate.swayPhase) * 0.14;
  const s = uiScale;

  const accent =
    crate.buff === 'spread' ? '#F97316' : crate.buff === 'frost' ? '#38BDF8' : '#FACC15';
  const label =
    crate.buff === 'spread' ? 'SPREAD' : crate.buff === 'frost' ? 'FROST' : 'RAIL';

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(sway);

  if (!isOrbital) {
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.arc(0, -24 * s, 21 * s, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -24 * s, 20.5 * s, Math.PI * 1.32, Math.PI * 1.68, false);
    ctx.lineTo(0, -24 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(-18 * s, -24 * s);
    ctx.lineTo(-9 * s, -5 * s);
    ctx.moveTo(18 * s, -24 * s);
    ctx.lineTo(9 * s, -5 * s);
    ctx.stroke();
  } else {
    // Thruster glow halo for Orbital drop pod
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 5 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.roundRect(-16 * s, -6 * s, 32 * s, 22 * s, 5 * s);
  ctx.fill();
  ctx.stroke();

  ctx.font = `800 ${Math.round(8.5 * s)}px 'Outfit', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.fillText(label, 0, 9 * s);

  ctx.restore();
}

function drawSkyburstTarget(
  ctx: CanvasRenderingContext2D,
  t: TurretTarget,
  width: number,
  height: number,
  uiScale: number,
  turret: { x: number; y: number },
  time: number
) {
  const sx = t.x * width;
  const sy = t.y * height;
  const s = t.depth * uiScale;
  const flap = Math.sin(t.animPhase);

  if (t.behavior === 'dive' && t.diveTelegraph > 0) {
    drawDiveWarning(ctx, sx, sy, turret, s, uiScale);
  }

  ctx.save();
  ctx.translate(sx, sy);

  if (t.behavior === 'golden') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 26 * s);
    g.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.behavior === 'civilian') {
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 19 * s, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (t.diving) {
    ctx.rotate(Math.atan2(t.vy * height, t.vx * width));
  } else {
    ctx.scale(t.facing, 1);
  }

  // Dangling Explosive Keg beneath Bomber
  if (t.behavior === 'bomber' && t.hasPayload) {
    ctx.save();
    ctx.scale(t.facing, 1);
    const kegSwing = Math.sin(time * 7 + t.id) * 3 * s;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 6 * s);
    ctx.lineTo(kegSwing, 20 * s);
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.roundRect(kegSwing - 10 * s, 18 * s, 20 * s, 17 * s, 4 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(kegSwing - 10 * s, 22 * s, 20 * s, 2.5 * s);
    ctx.fillRect(kegSwing - 10 * s, 29 * s, 20 * s, 2.5 * s);

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(kegSwing + 8 * s, 17 * s, (2.6 + Math.sin(time * 28) * 1.3) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const hitFlash = t.flashTimer > 0;
  const chilled = t.chilledTimer > 0;
  let bodyColor = '#1E293B';
  let wingColor = '#334155';
  let beakColor = '#F59E0B';
  let strokeColor = '#0F172A';
  let sizeMult = 1.0;

  if (t.behavior === 'parabolic') {
    bodyColor = '#9A3412';
    wingColor = '#EA580C';
    beakColor = '#FDE047';
  } else if (t.behavior === 'dive') {
    bodyColor = '#991B1B';
    wingColor = '#DC2626';
    beakColor = '#FDE047';
    sizeMult = 1.12;
  } else if (t.behavior === 'bomber') {
    bodyColor = '#475569';
    wingColor = '#64748B';
    beakColor = '#FB923C';
    sizeMult = 1.3;
  } else if (t.behavior === 'armored') {
    bodyColor = '#334155';
    wingColor = t.armorIntact ? '#94A3B8' : '#475569';
    beakColor = '#38BDF8';
    strokeColor = t.armorIntact ? '#E2E8F0' : '#0F172A';
    sizeMult = 1.18;
  } else if (t.behavior === 'golden') {
    bodyColor = '#F59E0B';
    wingColor = '#FDE047';
    beakColor = '#FFFFFF';
    strokeColor = '#FEF9C3';
  } else if (t.behavior === 'civilian') {
    bodyColor = '#F8FAFC';
    wingColor = '#E2E8F0';
    beakColor = '#FDBA74';
    strokeColor = '#94A3B8';
  }

  if (chilled) {
    bodyColor = '#0284C7';
    wingColor = '#7DD3FC';
  }
  if (hitFlash) {
    bodyColor = '#FFFFFF';
    wingColor = '#FFFFFF';
  }

  const bs = s * sizeMult;

  ctx.fillStyle = wingColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.5 * bs;
  ctx.beginPath();
  ctx.moveTo(-2 * bs, -2 * bs);
  ctx.quadraticCurveTo(-12 * bs, (-18 * flap - 6) * bs, -22 * bs, -16 * flap * bs);
  ctx.lineTo(-8 * bs, 2 * bs);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-12 * bs, 0);
  ctx.lineTo(-24 * bs, -5 * bs);
  ctx.lineTo(-22 * bs, 4 * bs);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, 15 * bs, 8.5 * bs, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(13 * bs, -4 * bs, 6.5 * bs, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = beakColor;
  ctx.beginPath();
  ctx.moveTo(18 * bs, -5 * bs);
  ctx.lineTo(26 * bs, -2.5 * bs);
  ctx.lineTo(18 * bs, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = t.behavior === 'civilian' ? '#0F172A' : '#FEF08A';
  ctx.beginPath();
  ctx.arc(15 * bs, -5.5 * bs, 1.8 * bs, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = wingColor;
  ctx.beginPath();
  ctx.moveTo(4 * bs, -1 * bs);
  ctx.quadraticCurveTo(-4 * bs, (20 * flap - 5) * bs, -18 * bs, 22 * flap * bs);
  ctx.lineTo(-7 * bs, 3 * bs);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (t.behavior === 'armored' && t.armorIntact) {
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.6 * bs;
    ctx.beginPath();
    ctx.arc(6 * bs, -2 * bs, 15 * bs, -Math.PI * 0.42, Math.PI * 0.35);
    ctx.stroke();
  }

  ctx.restore();
}

function drawOrbitalTarget(
  ctx: CanvasRenderingContext2D,
  t: TurretTarget,
  width: number,
  height: number,
  uiScale: number,
  turret: { x: number; y: number },
  time: number
) {
  const sx = t.x * width;
  const sy = t.y * height;
  const s = t.depth * uiScale;

  if (t.behavior === 'dive' && t.diveTelegraph > 0) {
    drawDiveWarning(ctx, sx, sy, turret, s, uiScale);
  }

  ctx.save();
  ctx.translate(sx, sy);

  const hitFlash = t.flashTimer > 0;
  const chilled = t.chilledTimer > 0;

  if (t.behavior === 'splitter' || t.behavior === 'splitter_child' || t.behavior === 'parabolic') {
    // Faceted Spinning Asteroid / Splitting Meteor with glowing magma cracks!
    const r = (t.behavior === 'splitter' ? 23 : 13.5) * s;
    ctx.rotate(t.rot);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : chilled ? '#0284C7' : '#475569';
    ctx.strokeStyle = t.behavior === 'splitter' ? '#F97316' : '#FDBA74';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    const sides = 7;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rad = r * (i % 2 === 0 ? 1.05 : 0.82);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing fracture vein showing it will split!
    if (t.behavior === 'splitter') {
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.2);
      ctx.lineTo(0, r * 0.1);
      ctx.lineTo(r * 0.55, -r * 0.35);
      ctx.stroke();
    }
  } else if (t.behavior === 'civilian') {
    // Friendly Blue Rescue Pod (Do Not Shoot!)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 20 * s, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.roundRect(-11 * s, -11 * s, 22 * s, 22 * s, 7 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0284C7';
    ctx.fillRect(-2 * s, -6 * s, 4 * s, 12 * s);
    ctx.fillRect(-6 * s, -2 * s, 12 * s, 4 * s);
  } else if (t.behavior === 'golden') {
    // Golden Solar Comet Probe
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24 * s);
    g.addColorStop(0, 'rgba(250, 204, 21, 0.65)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 24 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(16 * s * t.facing, 0);
    ctx.lineTo(-10 * s * t.facing, -9 * s);
    ctx.lineTo(-6 * s * t.facing, 0);
    ctx.lineTo(-10 * s * t.facing, 9 * s);
    ctx.closePath();
    ctx.fill();
  } else {
    // UFO Saucer / Dive Interceptor / Armored Cruiser / EMP Carrier
    const isBomber = t.behavior === 'bomber';
    const isArmored = t.behavior === 'armored';
    const isDive = t.behavior === 'dive';
    const scale = isBomber ? 1.25 : isArmored ? 1.16 : 1.0;
    const bs = s * scale;

    // Dangling EMP Charge beneath bomber drone
    if (isBomber && t.hasPayload) {
      const swing = Math.sin(time * 8 + t.id) * 3 * s;
      ctx.strokeStyle = '#818CF8';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.moveTo(0, 6 * bs);
      ctx.lineTo(swing, 21 * bs);
      ctx.stroke();

      ctx.fillStyle = '#6366F1';
      ctx.strokeStyle = '#E0E7FF';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.arc(swing, 23 * bs, 9 * bs, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Saucer hull
    ctx.fillStyle = hitFlash
      ? '#FFFFFF'
      : chilled
        ? '#0284C7'
        : isDive
          ? '#991B1B'
          : isArmored
            ? '#475569'
            : '#334155';
    ctx.strokeStyle = isDive ? '#F87171' : isArmored && t.armorIntact ? '#E0F2FE' : '#38BDF8';
    ctx.lineWidth = 1.8 * bs;
    ctx.beginPath();
    ctx.ellipse(0, 2 * bs, 20 * bs, 7.5 * bs, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing cockpit dome
    ctx.fillStyle = isDive ? '#FDE047' : '#7DD3FC';
    ctx.beginPath();
    ctx.arc(0, -1 * bs, 9 * bs, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Shield energy arc on Armored Cruiser
    if (isArmored && t.armorIntact) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.6 * bs;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * bs, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawDiveWarning(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  turret: { x: number; y: number },
  s: number,
  uiScale: number
) {
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
  ctx.lineWidth = 2 * uiScale;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(turret.x, turret.y - 20);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(sx, sy - 26 * s, 10 * uiScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `800 ${Math.round(12 * uiScale)}px 'Outfit', sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('!', sx, sy - 22 * s);
  ctx.restore();
}

function drawAimSightline(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  turret: { x: number; y: number },
  angle: number,
  weapon: WeaponBuff,
  feverActive: boolean,
  isOrbital: boolean,
  uiScale: number
) {
  const startDist = 48 * uiScale;
  const maxLen = Math.hypot(width, height) * 0.95;
  const x1 = turret.x + Math.cos(angle) * startDist;
  const y1 = turret.y + Math.sin(angle) * startDist;
  const x2 = turret.x + Math.cos(angle) * maxLen;
  const y2 = turret.y + Math.sin(angle) * maxLen;

  const accent = feverActive
    ? 'rgba(253, 224, 71, 0.55)'
    : weapon === 'rail'
      ? 'rgba(56, 189, 248, 0.65)'
      : weapon === 'frost'
        ? 'rgba(125, 211, 252, 0.45)'
        : isOrbital
          ? 'rgba(56, 189, 248, 0.42)'
          : 'rgba(251, 146, 60, 0.42)';

  ctx.save();
  const grad = ctx.createLinearGradient(x1, y1, x2, y2);
  grad.addColorStop(0, accent);
  grad.addColorStop(0.65, accent);
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = (weapon === 'rail' ? 2.2 : 1.5) * uiScale;
  ctx.setLineDash([8 * uiScale, 8 * uiScale]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Spread wing guides when Spread Flak is active
  if (weapon === 'spread') {
    ctx.globalAlpha = 0.55;
    for (const offset of [-0.16, 0.16]) {
      const sa = angle + offset;
      ctx.beginPath();
      ctx.moveTo(turret.x + Math.cos(sa) * startDist, turret.y + Math.sin(sa) * startDist);
      ctx.lineTo(turret.x + Math.cos(sa) * maxLen * 0.65, turret.y + Math.sin(sa) * maxLen * 0.65);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  ep: EnemyProjectile,
  uiScale: number,
  time: number
) {
  const s = uiScale;
  const pulse = 0.78 + 0.22 * Math.sin(time * 22 + ep.id);

  ctx.save();
  ctx.translate(ep.x, ep.y);

  // Outer shootable threat halo
  const haloColor =
    ep.kind === 'plasma' ? 'rgba(232, 121, 249, 0.42)' : 'rgba(239, 68, 68, 0.45)';
  const g = ctx.createRadialGradient(0, 0, 2 * s, 0, 0, 20 * s);
  g.addColorStop(0, haloColor);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 20 * s, 0, Math.PI * 2);
  ctx.fill();

  if (ep.kind === 'bomb') {
    ctx.rotate(ep.rot - Math.PI * 0.5);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 8 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blinking warning tip
    ctx.fillStyle = pulse > 0.86 ? '#FEF08A' : '#EF4444';
    ctx.beginPath();
    ctx.arc(0, 8 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (ep.kind === 'missile') {
    ctx.rotate(ep.rot);
    // Exhaust streak
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.lineWidth = 3.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22 * s, 0);
    ctx.lineTo(-9 * s, 0);
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(11 * s, 0);
    ctx.lineTo(-7 * s, -5 * s);
    ctx.lineTo(-10 * s, 0);
    ctx.lineTo(-7 * s, 5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Glowing Plasma Orb
    ctx.fillStyle = '#E879F9';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(0, 0, 8 * s * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawShell(
  ctx: CanvasRenderingContext2D,
  sh: TurretShell,
  uiScale: number,
  isOrbital: boolean
) {
  ctx.save();
  const accent = sh.fever
    ? '#FDE047'
    : sh.weapon === 'frost'
      ? '#38BDF8'
      : isOrbital
        ? '#38BDF8'
        : '#FB923C';

  const tailTime = sh.fever ? 0.036 : 0.028;
  const tx = sh.x - sh.vx * tailTime;
  const ty = sh.y - sh.vy * tailTime;

  const grad = ctx.createLinearGradient(tx, ty, sh.x, sh.y);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
  grad.addColorStop(0.55, accent);
  grad.addColorStop(1, '#FFFFFF');

  ctx.strokeStyle = grad;
  ctx.lineWidth = (sh.fever ? 5.2 : 3.8) * uiScale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(sh.x, sh.y);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(sh.x, sh.y, (sh.fever ? 4.0 : 3.2) * uiScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeam(ctx: CanvasRenderingContext2D, bm: BeamEffect, uiScale: number) {
  const alpha = Math.max(0, bm.life / bm.maxLife);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = bm.color;
  ctx.lineWidth = (bm.jagged ? 5.5 : 8.5) * uiScale * alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(bm.x1, bm.y1);
  if (bm.jagged) {
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const mx = bm.x1 + (bm.x2 - bm.x1) * t + (Math.random() - 0.5) * 22 * uiScale;
      const my = bm.y1 + (bm.y2 - bm.y1) * t + (Math.random() - 0.5) * 22 * uiScale;
      ctx.lineTo(mx, my);
    }
  }
  ctx.lineTo(bm.x2, bm.y2);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4 * uiScale * alpha;
  ctx.stroke();
  ctx.restore();
}

function drawBlast(ctx: CanvasRenderingContext2D, bl: BlastEffect, uiScale: number) {
  const prog = 1 - bl.life / bl.maxLife;
  const alpha = Math.max(0, 1 - prog);
  const currR = bl.maxRadius * (0.28 + prog * 0.72);

  ctx.save();
  const g = ctx.createRadialGradient(bl.x, bl.y, currR * 0.1, bl.x, bl.y, currR);
  g.addColorStop(0, bl.innerColor);
  g.addColorStop(0.55, bl.color);
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(bl.x, bl.y, currR, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = bl.innerColor;
  ctx.lineWidth = Math.max(1.5, 3.2 * uiScale * alpha);
  ctx.beginPath();
  ctx.arc(bl.x, bl.y, currR * 0.96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: TurretParticle) {
  const alpha = Math.max(0, p.life / p.maxLife);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.color;

  if (p.kind === 'feather') {
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size * 1.9, p.size * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'spark') {
    ctx.fillRect(-p.size * 1.8, -p.size * 0.45, p.size * 3.6, p.size * 0.9);
  } else if (p.kind === 'shard') {
    ctx.beginPath();
    ctx.moveTo(0, -p.size * 1.4);
    ctx.lineTo(p.size, p.size * 0.8);
    ctx.lineTo(-p.size, p.size * 0.5);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, p.size * (1.4 - alpha * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBastionAndTurret(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  turret: { x: number; y: number },
  angle: number,
  recoilLeft: number,
  recoilRight: number,
  muzzleFlash: number,
  muzzleSide: -1 | 1,
  ammo: number,
  maxAmmo: number,
  ammoReloadProgress: number,
  feverActive: boolean,
  activeWeapon: WeaponBuff,
  towerFlash: number,
  isOrbital: boolean,
  uiScale: number
) {
  const s = uiScale;
  const parapetY = turret.y + 18 * s;

  ctx.save();
  ctx.fillStyle = towerFlash > 0 ? '#991B1B' : isOrbital ? '#0F172A' : '#1E293B';
  ctx.strokeStyle = isOrbital ? '#334155' : '#0F172A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, height + 20);
  ctx.lineTo(-20, parapetY + 12 * s);
  ctx.lineTo(width * 0.2, parapetY + 4 * s);
  ctx.lineTo(width * 0.35, parapetY - 4 * s);
  ctx.lineTo(width * 0.65, parapetY - 4 * s);
  ctx.lineTo(width * 0.8, parapetY + 4 * s);
  ctx.lineTo(width + 20, parapetY + 12 * s);
  ctx.lineTo(width + 20, height + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = feverActive
    ? 'rgba(253, 224, 71, 0.6)'
    : isOrbital
      ? 'rgba(56, 189, 248, 0.45)'
      : 'rgba(203, 213, 225, 0.26)';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(-10, parapetY + 12 * s);
  ctx.lineTo(width * 0.2, parapetY + 4 * s);
  ctx.lineTo(width * 0.35, parapetY - 4 * s);
  ctx.lineTo(width * 0.65, parapetY - 4 * s);
  ctx.lineTo(width * 0.8, parapetY + 4 * s);
  ctx.lineTo(width + 10, parapetY + 12 * s);
  ctx.stroke();

  // Turret pedestal mount
  ctx.fillStyle = isOrbital ? '#1E293B' : '#334155';
  ctx.strokeStyle = isOrbital ? '#38BDF8' : '#0F172A';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(turret.x, turret.y + 12 * s, 38 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Diegetic Ammo Pips
  const pipGap = Math.min(11 * s, (120 * s) / Math.max(6, maxAmmo));
  const startX = turret.x - (maxAmmo - 1) * pipGap * 0.5;
  const pipY = turret.y + 30 * s;
  const pipActiveColor = feverActive ? '#FDE047' : isOrbital ? '#38BDF8' : '#FB923C';

  for (let i = 0; i < maxAmmo; i++) {
    const px = startX + i * pipGap;
    const loaded = i < ammo;
    const reloading = i === ammo;
    ctx.fillStyle = loaded ? pipActiveColor : 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = loaded ? '#F8FAFC' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.roundRect(px - 3.2 * s, pipY - 6 * s, 6.4 * s, 12 * s, 2.2 * s);
    ctx.fill();
    ctx.stroke();

    if (reloading && ammoReloadProgress > 0.02) {
      ctx.fillStyle = pipActiveColor;
      ctx.globalAlpha = 0.55;
      const h = 10 * s * ammoReloadProgress;
      ctx.fillRect(px - 2.2 * s, pipY + 5 * s - h, 4.4 * s, h);
      ctx.globalAlpha = 1;
    }
  }

  // Rotating Twin-Barrel Turret
  ctx.translate(turret.x, turret.y);
  ctx.rotate(angle + Math.PI * 0.5);

  const barrelAccent = feverActive
    ? '#FACC15'
    : activeWeapon === 'frost'
      ? '#38BDF8'
      : activeWeapon === 'rail'
        ? '#FDE047'
        : isOrbital
          ? '#38BDF8'
          : '#F97316';

  const drawBarrel = (offsetX: number, recoil: number) => {
    const ry = recoil * 11 * s;
    ctx.fillStyle = isOrbital ? '#334155' : '#475569';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.roundRect(offsetX - 4.5 * s, -44 * s + ry, 9 * s, 36 * s, 2.5 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = barrelAccent;
    ctx.fillRect(offsetX - 5.2 * s, -44 * s + ry, 10.4 * s, 5.5 * s);
  };

  drawBarrel(-10 * s, recoilLeft);
  drawBarrel(10 * s, recoilRight);

  if (muzzleFlash > 0.05) {
    const mx = muzzleSide * 10 * s;
    const my = -49 * s;
    ctx.save();
    ctx.globalAlpha = muzzleFlash;
    ctx.fillStyle = isOrbital ? '#7DD3FC' : '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(mx, my, 9 * s * muzzleFlash, 16 * s * muzzleFlash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(mx, my + 3 * s, 5 * s * muzzleFlash, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = isOrbital ? '#1E293B' : '#334155';
  ctx.strokeStyle = isOrbital ? '#38BDF8' : '#0F172A';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.roundRect(-22 * s, -15 * s, 44 * s, 28 * s, 10 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = barrelAccent;
  ctx.beginPath();
  ctx.roundRect(-11 * s, -9 * s, 22 * s, 10 * s, 4 * s);
  ctx.fill();

  ctx.fillStyle = '#E0F2FE';
  ctx.beginPath();
  ctx.arc(0, -4 * s, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
