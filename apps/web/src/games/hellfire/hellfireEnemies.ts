/**
 * GAMEPAD.win — Hellfire Rider Polymorphic Enemy Archetypes (OOP)
 *
 * Extends the reusable BaseEnemyEntity abstract class with distinct AI
 * behaviors and Luminous 2.5D Canvas visuals:
 * - RivalBikerEnemy: Armored Demon Marauder charging on a blazing chopper
 * - LeaperDemonEnemy: Crouching Stalker that telegraphs (!) and leaps onto the hero
 * - ChaserRiderEnemy: Spectral Raider on a hover-bike that hops & turbo-surges
 * - WraithHoverEnemy: Swooping aerial phantom weaving across jump lanes
 */

import { BaseEnemyEntity, type EntityUpdateContext } from '@crickiq/game-engine';

export type HellfireEnemyArchetype =
  | 'rival_biker'
  | 'leaper_demon'
  | 'chaser_rider'
  | 'wraith';

/**
 * Rival Biker ("Hellcycle Marauder")
 * Charges head-on down the road on a spiked demon chopper; pops a fiery
 * wheelie burst when closing within 320px of the hero.
 */
export class RivalBikerEnemy extends BaseEnemyEntity {
  private wheelSpin = 0;
  private wheeliePitch = 0;
  private lunged = false;

  constructor(id: number, x: number, aggression: number) {
    super({
      id,
      archetype: 'rival_biker',
      displayName: 'Demon Biker',
      x,
      y: 0,
      width: 72,
      height: 50,
      vx: -(125 + aggression * 55),
      scoreValue: 260,
      infernoReward: 18,
      smashLabel: 'BIKER WRECKED!',
      damageReason: 'Rival Demon Biker collision! Jump over or Chain Whip (Space) to wreck them.',
      accentColor: '#FB7185',
    });
  }

  protected override onUpdateAI(ctx: EntityUpdateContext): void {
    const distToPlayer = this.x - ctx.playerX;
    if (!this.lunged && distToPlayer < 330 && distToPlayer > 60) {
      this.lunged = true;
      this.vx -= 75 * ctx.difficultyScale;
    }

    this.x += this.vx * ctx.dt;
    this.wheelSpin -= (ctx.playerSpeed * 0.02 + Math.abs(this.vx) * 0.04) * ctx.dt;
    const targetPitch = this.lunged ? 0.2 : Math.sin(this.phase * 1.4) * 0.04;
    this.wheeliePitch += (targetPitch - this.wheeliePitch) * Math.min(1, ctx.dt * 9);
  }

  public override render(ctx: CanvasRenderingContext2D, groundY: number): void {
    const cx = this.x + this.width * 0.5;
    const baseY = groundY - this.y;

    ctx.save();
    ctx.translate(cx, baseY - 14);
    ctx.rotate(this.wheeliePitch);

    // Exhaust glow trailing right (since biker rides leftward toward player)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const exGrad = ctx.createRadialGradient(34, 4, 2, 34, 4, 26);
    exGrad.addColorStop(0, '#FEF08A');
    exGrad.addColorStop(0.45, '#F43F5E');
    exGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = exGrad;
    ctx.beginPath();
    ctx.arc(34, 4, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Two blazing spiked wheels (facing left)
    for (const wx of [-22, 22]) {
      ctx.save();
      ctx.translate(wx, 4);
      ctx.rotate(this.wheelSpin);
      ctx.strokeStyle = this.hitFlash > 0 ? '#FFFFFF' : '#F43F5E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 1.6;
      for (let s = 0; s < 4; s += 1) {
        const a = (Math.PI * 0.5) * s;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -9, Math.sin(a) * -9);
        ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Armored dark-crimson chopper chassis
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFBEB' : '#1E0A1B';
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.lineTo(-14, -14); // raked front fork facing left
    ctx.lineTo(4, -12);
    ctx.lineTo(24, -4);
    ctx.lineTo(16, 5);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing headlamp cone pointing toward hero
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-18, -11, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Horned Demon Biker silhouette leaning forward
    ctx.fillStyle = '#0F0718';
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -12);
    ctx.lineTo(-6, -24);
    ctx.lineTo(6, -28);
    ctx.lineTo(18, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet skull + horns
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(0, -30, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-2.6, -30, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Leaper Demon ("Pouncing Hellhound / Stalker")
 * Crouches on the track, telegraphs with an amber/crimson '!' glow, and
 * springs into a high parabolic leap aimed directly at the hero's bike!
 */
export class LeaperDemonEnemy extends BaseEnemyEntity {
  private leapState: 'stalking' | 'telegraph' | 'leaping' | 'landed' = 'stalking';
  private telegraphTimer = 0;

  constructor(id: number, x: number, aggression: number) {
    super({
      id,
      archetype: 'leaper_demon',
      displayName: 'Leaper Stalker',
      x,
      y: 0,
      width: 48,
      height: 44,
      vx: -(45 + aggression * 25),
      vy: 0,
      scoreValue: 280,
      infernoReward: 20,
      smashLabel: 'LEAPER SMASH!',
      damageReason: 'Pounced by a Leaper Stalker! Duck underneath, leap higher, or Chain Whip mid-air!',
      accentColor: '#F59E0B',
    });
  }

  public override getDefeatBanner(): string {
    return this.leapState === 'leaping' ? 'AIR INTERCEPT!' : this.smashLabel;
  }

  protected override onUpdateAI(ctx: EntityUpdateContext): void {
    const distToPlayer = this.x - ctx.playerX;

    if (this.leapState === 'stalking') {
      this.x += this.vx * ctx.dt;
      if (distToPlayer < 410 && distToPlayer > 140) {
        this.leapState = 'telegraph';
        this.telegraphTimer = 0.24;
      }
    } else if (this.leapState === 'telegraph') {
      this.x += this.vx * 0.45 * ctx.dt;
      this.telegraphTimer -= ctx.dt;
      if (this.telegraphTimer <= 0) {
        this.leapState = 'leaping';
        // Aim a juicy readable parabolic pounce toward the hero's altitude
        this.vy = 520 + Math.min(180, ctx.playerY * 0.75) + (ctx.difficultyScale - 1) * 70;
        this.vx = -(210 + ctx.difficultyScale * 48);
      }
    } else if (this.leapState === 'leaping') {
      this.x += this.vx * ctx.dt;
      this.vy -= 1420 * ctx.dt;
      this.y += this.vy * ctx.dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.leapState = 'landed';
        this.vx = -65;
      }
    } else {
      this.x += this.vx * ctx.dt;
    }
  }

  public override render(ctx: CanvasRenderingContext2D, groundY: number): void {
    const cx = this.x + this.width * 0.5;
    const cy = groundY - this.y - this.height * 0.5;
    const isCrouching = this.leapState === 'telegraph';
    const isAirborne = this.leapState === 'leaping';

    ctx.save();
    ctx.translate(cx, cy + (isCrouching ? 6 : 0));
    if (isAirborne) {
      const tilt = Math.max(-0.55, Math.min(0.55, -this.vy / 900));
      ctx.rotate(tilt);
    }

    // Fiery aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, isAirborne ? 34 : 26);
    aura.addColorStop(0, isCrouching ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.72)');
    aura.addColorStop(0.6, 'rgba(220, 38, 38, 0.35)');
    aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, isAirborne ? 34 : 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Predatory hunched hellhound/stalker body
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#240B14';
    ctx.strokeStyle = isCrouching ? '#FEF08A' : '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 4); // clawed snout left
    ctx.lineTo(-10, -14); // ears/horns
    ctx.lineTo(4, -10);
    ctx.lineTo(20, -14); // spiked tail/back
    ctx.lineTo(18, 12);
    ctx.lineTo(4, 16);
    ctx.lineTo(-14, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing predatory eyes
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-11, -2, 2.8, 0, Math.PI * 2);
    ctx.arc(-4, -3, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Telegraph '!' alert right above stalker right before it jumps onto the hero
    if (isCrouching) {
      ctx.font = '900 16px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('!', 0, -24);
    }

    ctx.restore();
  }
}

/**
 * Chaser Rider ("Spectral Hover-Raider")
 * Rides an emerald-violet spectral hover-bike that hops rhythmically along
 * the road with plasma trails—rewarding aerial or timed Chain Whips.
 */
export class ChaserRiderEnemy extends BaseEnemyEntity {
  private hopCooldown = 0.65;

  constructor(id: number, x: number, aggression: number) {
    super({
      id,
      archetype: 'chaser_rider',
      displayName: 'Spectral Raider',
      x,
      y: 8,
      width: 68,
      height: 46,
      vx: -(105 + aggression * 48),
      vy: 0,
      scoreValue: 290,
      infernoReward: 19,
      smashLabel: 'RAIDER SHATTERED!',
      damageReason: 'Spectral Hover-Raider hit! Time your Chain Whip (Space) or jump cleanly over.',
      accentColor: '#34D399',
    });
  }

  protected override onUpdateAI(ctx: EntityUpdateContext): void {
    this.x += this.vx * ctx.dt;
    this.hopCooldown -= ctx.dt;

    if (this.y <= 8 && this.hopCooldown <= 0 && this.x - ctx.playerX < 460 && this.x - ctx.playerX > 90) {
      this.vy = 390 + (ctx.difficultyScale - 1) * 60;
      this.hopCooldown = 1.15;
    }

    if (this.y > 8 || this.vy > 0) {
      this.vy -= 1320 * ctx.dt;
      this.y += this.vy * ctx.dt;
      if (this.y < 8) {
        this.y = 8;
        this.vy = 0;
      }
    }
  }

  public override render(ctx: CanvasRenderingContext2D, groundY: number): void {
    const cx = this.x + this.width * 0.5;
    const cy = groundY - this.y - this.height * 0.5;

    ctx.save();
    ctx.translate(cx, cy);

    // Emerald-violet hover thruster glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 14, 2, 0, 14, 30);
    glow.addColorStop(0, 'rgba(110, 231, 183, 0.85)');
    glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.35)');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 14, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sleek hover-chopper hull
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#11182E';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, 6);
    ctx.lineTo(-14, -8);
    ctx.lineTo(18, -6);
    ctx.lineTo(30, 6);
    ctx.lineTo(14, 14);
    ctx.lineTo(-18, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spectral hooded rider
    ctx.fillStyle = '#1E1038';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(0, -24);
    ctx.lineTo(14, -18);
    ctx.lineTo(12, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing emerald visor
    ctx.fillStyle = '#6EE7B7';
    ctx.fillRect(-3, -19, 7, 3);

    ctx.restore();
  }
}

/**
 * Wraith Hover ("Swooping Phantom")
 * Aerial specter weaving in a smooth sine wave across jump heights.
 */
export class WraithHoverEnemy extends BaseEnemyEntity {
  private readonly baseAltitude: number;

  constructor(id: number, x: number, altitude: number, aggression: number) {
    super({
      id,
      archetype: 'wraith',
      displayName: 'Phantom Wraith',
      x,
      y: altitude,
      width: 56,
      height: 48,
      vx: -(95 + aggression * 34),
      scoreValue: 220,
      infernoReward: 16,
      smashLabel: 'WRAITH SMASH!',
      damageReason: 'Phantom Wraith hit! Whip your Hellfire Chain (Space) to banish aerial demons.',
      accentColor: '#A855F7',
    });
    this.baseAltitude = altitude;
  }

  protected override onUpdateAI(ctx: EntityUpdateContext): void {
    this.x += this.vx * ctx.dt;
    this.y = Math.max(14, this.baseAltitude + Math.sin(this.phase * 1.15) * 24);
  }

  public override render(ctx: CanvasRenderingContext2D, groundY: number): void {
    const cx = this.x + this.width * 0.5;
    const cy = groundY - this.y - this.height * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    aura.addColorStop(0, 'rgba(244, 63, 94, 0.72)');
    aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.35)');
    aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#1E1032';
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 4);
    ctx.lineTo(cx - 10, cy - 18);
    ctx.lineTo(cx, cy - 8);
    ctx.lineTo(cx + 14, cy - 20);
    ctx.lineTo(cx + 24, cy + 6);
    ctx.lineTo(cx, cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.arc(cx - 7, cy - 1, 3, 0, Math.PI * 2);
    ctx.arc(cx + 5, cy - 1, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * OOP Factory for instantiating concrete Hellfire enemy archetypes cleanly.
 */
export class HellfireEnemyFactory {
  public static create(params: {
    id: number;
    archetype: HellfireEnemyArchetype;
    x: number;
    aggression: number;
    altitude?: number;
  }): BaseEnemyEntity {
    switch (params.archetype) {
      case 'rival_biker':
        return new RivalBikerEnemy(params.id, params.x, params.aggression);
      case 'leaper_demon':
        return new LeaperDemonEnemy(params.id, params.x, params.aggression);
      case 'chaser_rider':
        return new ChaserRiderEnemy(params.id, params.x, params.aggression);
      case 'wraith':
      default:
        return new WraithHoverEnemy(params.id, params.x, params.altitude ?? 46, params.aggression);
    }
  }
}
