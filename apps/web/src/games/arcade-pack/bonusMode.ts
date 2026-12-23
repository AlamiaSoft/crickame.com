export interface BonusModeConfig {
  scoreMultiplier: number;
  coinsPerBonusKill: number;
  maxBonusCoins: number;
  toastDurationSec: number;
  celebrationDurationSec: number;
}

export const DEFAULT_BONUS_MODE_CONFIG: BonusModeConfig = {
  scoreMultiplier: 1.5,
  coinsPerBonusKill: 5,
  maxBonusCoins: 100,
  toastDurationSec: 2.6,
  celebrationDurationSec: 1.25,
};

export interface BonusModeSnapshot {
  active: boolean;
  bonusKills: number;
  bonusCoins: number;
  scoreMultiplier: number;
  toastRemainingSec: number;
  celebrationPulse: number;
  remainingSec: number;
  timeProgress: number;
  allWavesSpawned: boolean;
}

export interface BonusProgressOutcome {
  justActivated: boolean;
  isBonusHit: boolean;
  scoreMultiplier: number;
  bonusKills: number;
}

export function createInactiveBonusSnapshot(
  scoreMultiplier = DEFAULT_BONUS_MODE_CONFIG.scoreMultiplier
): BonusModeSnapshot {
  return {
    active: false,
    bonusKills: 0,
    bonusCoins: 0,
    scoreMultiplier,
    toastRemainingSec: 0,
    celebrationPulse: 0,
    remainingSec: 0,
    timeProgress: 0,
    allWavesSpawned: false,
  };
}

/**
 * Reusable quota-to-Bonus-Mode state tracker for wave/stage arcade games.
 * Transitions seamlessly once `totalHits >= quota` without pausing gameplay,
 * tracking overkill kills, bonus coins, celebration pulse, and top-toast timing.
 */
export class BonusModeTracker {
  private config: BonusModeConfig = { ...DEFAULT_BONUS_MODE_CONFIG };
  private quota = 0;
  private totalDurationSec = 0;
  private active = false;
  private activatedAtSec = 0;
  private bonusKills = 0;
  private bonusCoins = 0;
  private toastRemainingSec = 0;
  private celebrationRemainingSec = 0;
  private remainingSec = 0;
  private timeProgress = 0;
  private allWavesSpawned = false;

  public reset(
    quota: number,
    totalDurationSec: number,
    config?: Partial<BonusModeConfig>
  ): void {
    this.config = { ...DEFAULT_BONUS_MODE_CONFIG, ...config };
    this.quota = Math.max(0, quota);
    this.totalDurationSec = Math.max(0, totalDurationSec);
    this.active = false;
    this.activatedAtSec = 0;
    this.bonusKills = 0;
    this.bonusCoins = 0;
    this.toastRemainingSec = 0;
    this.celebrationRemainingSec = 0;
    this.remainingSec = Math.max(0, this.totalDurationSec);
    this.timeProgress = 0;
    this.allWavesSpawned = false;
  }

  public extendDuration(extraSec: number): void {
    if (extraSec > 0) {
      this.totalDurationSec += extraSec;
    }
  }

  public recordProgress(
    totalHits: number,
    elapsedSec: number
  ): BonusProgressOutcome {
    if (this.quota <= 0) {
      return {
        justActivated: false,
        isBonusHit: false,
        scoreMultiplier: 1,
        bonusKills: 0,
      };
    }

    if (!this.active && totalHits >= this.quota) {
      this.active = true;
      this.activatedAtSec = Math.max(0, elapsedSec);
      this.toastRemainingSec = this.config.toastDurationSec;
      this.celebrationRemainingSec = this.config.celebrationDurationSec;
      this.remainingSec = Math.max(0, this.totalDurationSec - this.activatedAtSec);
      this.timeProgress = this.remainingSec > 0 ? 1 : 0;
      const overkill = Math.max(0, totalHits - this.quota);
      if (overkill > 0) {
        this.bonusKills = overkill;
        this.bonusCoins = Math.min(
          this.config.maxBonusCoins,
          this.bonusKills * this.config.coinsPerBonusKill
        );
      }
      return {
        justActivated: true,
        isBonusHit: false,
        scoreMultiplier: 1,
        bonusKills: this.bonusKills,
      };
    }

    if (this.active) {
      this.bonusKills += 1;
      this.bonusCoins = Math.min(
        this.config.maxBonusCoins,
        this.bonusKills * this.config.coinsPerBonusKill
      );
      return {
        justActivated: false,
        isBonusHit: true,
        scoreMultiplier: this.config.scoreMultiplier,
        bonusKills: this.bonusKills,
      };
    }

    return {
      justActivated: false,
      isBonusHit: false,
      scoreMultiplier: 1,
      bonusKills: 0,
    };
  }

  public tick(
    dt: number,
    elapsedSec: number,
    allWavesSpawned: boolean
  ): void {
    const step = Math.max(0, dt);
    this.allWavesSpawned = allWavesSpawned;

    if (this.toastRemainingSec > 0) {
      this.toastRemainingSec = Math.max(0, this.toastRemainingSec - step);
    }
    if (this.celebrationRemainingSec > 0) {
      this.celebrationRemainingSec = Math.max(
        0,
        this.celebrationRemainingSec - step
      );
    }

    this.remainingSec = Math.max(0, this.totalDurationSec - elapsedSec);
    if (this.active) {
      const windowDur = Math.max(1, this.totalDurationSec - this.activatedAtSec);
      this.timeProgress =
        this.remainingSec > 0
          ? Math.max(0, Math.min(1, this.remainingSec / windowDur))
          : 0;
    } else {
      this.timeProgress = 0;
    }
  }

  public snapshot(): BonusModeSnapshot {
    const celebDur = Math.max(0.001, this.config.celebrationDurationSec);
    return {
      active: this.active,
      bonusKills: this.bonusKills,
      bonusCoins: this.bonusCoins,
      scoreMultiplier: this.config.scoreMultiplier,
      toastRemainingSec: this.toastRemainingSec,
      celebrationPulse: Math.max(
        0,
        Math.min(1, this.celebrationRemainingSec / celebDur)
      ),
      remainingSec: this.remainingSec,
      timeProgress: this.timeProgress,
      allWavesSpawned: this.allWavesSpawned,
    };
  }
}

export interface BonusCanvasFxOptions {
  active: boolean;
  celebrationPulse: number;
  time: number;
  originX?: number;
  originY?: number;
}

/**
 * Lightweight, shadowBlur-free Canvas 2D celebration & active edge rim glow.
 * Safe for 60fps mobile rendering across any arcade game canvas.
 */
export function drawBonusModeCanvasFx(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: BonusCanvasFxOptions
): void {
  const { active, celebrationPulse, time } = opts;
  if (!active && celebrationPulse <= 0) return;

  ctx.save();

  // 1. Subtle pulsing gold-emerald edge rim glow while Bonus Mode is active
  if (active) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const edgeAlpha = 0.14 + pulse * 0.1;
    const thickness = Math.max(18, Math.min(44, Math.min(width, height) * 0.055));

    const topGrad = ctx.createLinearGradient(0, 0, 0, thickness);
    topGrad.addColorStop(0, `rgba(251, 191, 36, ${edgeAlpha.toFixed(3)})`);
    topGrad.addColorStop(0.55, `rgba(52, 211, 153, ${(edgeAlpha * 0.4).toFixed(3)})`);
    topGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, width, thickness);

    const leftGrad = ctx.createLinearGradient(0, 0, thickness, 0);
    leftGrad.addColorStop(0, `rgba(251, 191, 36, ${(edgeAlpha * 0.85).toFixed(3)})`);
    leftGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, thickness, height);

    const rightGrad = ctx.createLinearGradient(width, 0, width - thickness, 0);
    rightGrad.addColorStop(0, `rgba(52, 211, 153, ${(edgeAlpha * 0.8).toFixed(3)})`);
    rightGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(width - thickness, 0, thickness, height);

    // Crisp luminous hairline top trim
    ctx.strokeStyle = `rgba(253, 224, 71, ${(0.28 + pulse * 0.24).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(width, 1);
    ctx.stroke();
  }

  // 2. One-shot expanding double-ring golden shockwave + radiating rays
  if (celebrationPulse > 0) {
    const ox = opts.originX ?? width * 0.5;
    const oy = opts.originY ?? height * 0.35;
    const prog = 1 - celebrationPulse;
    const eased = 1 - Math.pow(1 - prog, 3);
    const maxR = Math.min(width, height) * 0.42;
    const outerR = 20 + eased * maxR;
    const innerR = 10 + eased * maxR * 0.68;
    const alpha = Math.max(0, celebrationPulse);

    // Soft radial golden halo
    const halo = ctx.createRadialGradient(ox, oy, innerR * 0.3, ox, oy, outerR);
    halo.addColorStop(0, `rgba(254, 240, 138, ${(alpha * 0.22).toFixed(3)})`);
    halo.addColorStop(0.6, `rgba(251, 191, 36, ${(alpha * 0.12).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(ox, oy, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Outer golden ring (double-stroke fake glow)
    ctx.strokeStyle = `rgba(251, 191, 36, ${(alpha * 0.35).toFixed(3)})`;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.beginPath();
    ctx.arc(ox, oy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 249, 195, ${(alpha * 0.9).toFixed(3)})`;
    ctx.lineWidth = 2.6 * alpha + 0.8;
    ctx.beginPath();
    ctx.arc(ox, oy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner emerald accent ring
    ctx.strokeStyle = `rgba(52, 211, 153, ${(alpha * 0.7).toFixed(3)})`;
    ctx.lineWidth = 2.2 * alpha + 0.6;
    ctx.beginPath();
    ctx.arc(ox, oy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // 12 radiating golden celebration rays
    const rayCount = 12;
    const rayStart = innerR * 0.72;
    const rayEnd = outerR * 1.1;
    ctx.lineCap = 'round';
    for (let i = 0; i < rayCount; i++) {
      const angle = (i / rayCount) * Math.PI * 2 + prog * 0.35;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const lenFactor = i % 2 === 0 ? 1 : 0.78;
      ctx.strokeStyle =
        i % 3 === 0
          ? `rgba(52, 211, 153, ${(alpha * 0.82).toFixed(3)})`
          : `rgba(253, 224, 71, ${(alpha * 0.88).toFixed(3)})`;
      ctx.lineWidth = (i % 2 === 0 ? 3.2 : 2) * alpha + 0.6;
      ctx.beginPath();
      ctx.moveTo(ox + cos * rayStart, oy + sin * rayStart);
      ctx.lineTo(ox + cos * rayEnd * lenFactor, oy + sin * rayEnd * lenFactor);
      ctx.stroke();
    }
  }

  ctx.restore();
}
