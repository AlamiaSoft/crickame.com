/**
 * GAMEPAD.win — Hellfire Rider Polymorphic Enemy Archetypes (OOP)
 *
 * Extends the reusable BaseEnemyEntity abstract class with distinct AI
 * behaviors and high-fidelity illustrated matte-cutout Canvas sprites
 * (matching the user's Hellfire Bike & Emerald Skull Helmet art direction):
 * - RivalBikerEnemy: Armored Demon Marauder charging on a blazing chopper
 * - LeaperDemonEnemy: Crouching Stalker that telegraphs (!) and leaps onto the hero
 * - ChaserRiderEnemy: Spectral Raider on a violet hover-bike that hops & turbo-surges
 * - WraithHoverEnemy: Swooping aerial phantom weaving across jump lanes
 */

import { BaseEnemyEntity, type EntityUpdateContext } from './stageGenerator';
import { getHellfireSpriteBank } from './hellfireSprites';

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
      width: 82,
      height: 58,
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
    const targetPitch = this.lunged ? 0.16 : Math.sin(this.phase * 1.4) * 0.035;
    this.wheeliePitch += (targetPitch - this.wheeliePitch) * Math.min(1, ctx.dt * 9);
  }

  public override render(ctx: CanvasRenderingContext2D, groundY: number): void {
    const cx = this.x + this.width * 0.5;
    const baseY = groundY - this.y;
    const sprite = getHellfireSpriteBank().enemies.rival_biker;

    ctx.save();
    ctx.translate(cx, baseY - 12);
    ctx.rotate(this.wheeliePitch);

    // Grounded molten crimson under-glow & rear exhaust flare
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const under = ctx.createRadialGradient(0, 12, 6, 0, 12, 54);
    under.addColorStop(0, 'rgba(251, 113, 133, 0.58)');
    under.addColorStop(0.55, 'rgba(249, 115, 22, 0.28)');
    under.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = under;
    ctx.beginPath();
    ctx.ellipse(0, 12, 54, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const exGrad = ctx.createRadialGradient(44, 2, 2, 44, 2, 28);
    exGrad.addColorStop(0, '#FEF08A');
    exGrad.addColorStop(0.45, '#F43F5E');
    exGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = exGrad;
    ctx.beginPath();
    ctx.arc(44, 2, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (sprite) {
      const size = 122;
      const bounce = Math.sin(this.phase * 3.4) * 1.8;
      ctx.drawImage(sprite, -size * 0.5, -size * 0.78 + bounce, size, size);
      if (this.hitFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(sprite, -size * 0.5, -size * 0.78 + bounce, size, size);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // Minimal loading fallback
    for (const wx of [-22, 22]) {
      ctx.save();
      ctx.translate(wx, 4);
      ctx.rotate(this.wheelSpin);
      ctx.strokeStyle = this.hitFlash > 0 ? '#FFFFFF' : '#F43F5E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = this.hitFlash > 0 ? '#FFFBEB' : '#1E0A1B';
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 2;
    ctx.fillRect(-24, -14, 48, 20);
    ctx.strokeRect(-24, -14, 48, 20);
    ctx.restore();
  }
}

/**
 * Leaper Demon ("Pouncing Hellstalker")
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
      width: 56,
      height: 50,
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
    const sprite = getHellfireSpriteBank().enemies.leaper_demon;

    ctx.save();
    ctx.translate(cx, cy + (isCrouching ? 6 : 0));
    if (isAirborne) {
      const tilt = Math.max(-0.48, Math.min(0.48, -this.vy / 950));
      ctx.rotate(tilt);
    }

    // Fiery molten magma aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 4, 4, 0, 4, isAirborne ? 46 : 36);
    aura.addColorStop(0, isCrouching ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.58)');
    aura.addColorStop(0.6, 'rgba(220, 38, 38, 0.25)');
    aura.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 4, isAirborne ? 46 : 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (sprite) {
      const size = 104;
      const sx = isCrouching ? 1.12 : 1;
      const sy = isCrouching ? 0.84 : 1;
      ctx.save();
      ctx.scale(sx, sy);
      ctx.drawImage(sprite, -size * 0.5, -size * 0.54, size, size);
      if (this.hitFlash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(sprite, -size * 0.5, -size * 0.54, size, size);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#240B14';
      ctx.strokeStyle = isCrouching ? '#FEF08A' : '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Telegraph '!' alert right above stalker right before it jumps onto the hero
    if (isCrouching) {
      ctx.font = '900 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FEF08A';
      ctx.fillText('!', 0, -40);
    }

    ctx.restore();
  }
}

/**
 * Chaser Rider ("Spectral Hover-Raider")
 * Rides a neon-violet obsidian hover-bike that hops rhythmically along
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
      width: 78,
      height: 52,
      vx: -(105 + aggression * 48),
      vy: 0,
      scoreValue: 290,
      infernoReward: 19,
      smashLabel: 'RAIDER SHATTERED!',
      damageReason: 'Spectral Hover-Raider hit! Time your Chain Whip (Space) or jump cleanly over.',
      accentColor: '#C084FC',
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
    const sprite = getHellfireSpriteBank().enemies.chaser_rider;

    ctx.save();
    ctx.translate(cx, cy);
    const tilt = Math.max(-0.22, Math.min(0.22, -this.vy / 1500));
    ctx.rotate(tilt);

    // Electric neon-violet plasma hover-thruster glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(0, 16, 4, 0, 16, 44);
    glow.addColorStop(0, 'rgba(216, 180, 254, 0.72)');
    glow.addColorStop(0.55, 'rgba(168, 85, 247, 0.34)');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 16, 48, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (sprite) {
      const size = 120;
      const hover = Math.sin(this.phase * 2.8) * 2.5;
      ctx.drawImage(sprite, -size * 0.5, -size * 0.56 + hover, size, size);
      if (this.hitFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(sprite, -size * 0.5, -size * 0.56 + hover, size, size);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#11182E';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2;
    ctx.fillRect(-28, -10, 56, 22);
    ctx.strokeRect(-28, -10, 56, 22);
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
      width: 60,
      height: 54,
      vx: -(95 + aggression * 34),
      scoreValue: 220,
      infernoReward: 16,
      smashLabel: 'WRAITH SMASH!',
      damageReason: 'Phantom Wraith hit! Whip your Hellfire Chain (Space) to banish aerial demons.',
      accentColor: '#38F2FF',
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
    const sprite = getHellfireSpriteBank().enemies.wraith;

    ctx.save();
    ctx.translate(cx, cy);

    // Ethereal cyan-violet spectral aura
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
    aura.addColorStop(0, 'rgba(56, 242, 255, 0.56)');
    aura.addColorStop(0.55, 'rgba(168, 85, 247, 0.28)');
    aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (sprite) {
      const size = 108;
      const sway = Math.sin(this.phase * 1.8) * 0.08;
      ctx.rotate(sway);
      ctx.drawImage(sprite, -size * 0.5, -size * 0.52, size, size);
      if (this.hitFlash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.78;
        ctx.drawImage(sprite, -size * 0.5, -size * 0.52, size, size);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = this.hitFlash > 0 ? '#FFFFFF' : '#1E1032';
    ctx.strokeStyle = '#38F2FF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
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
