/**
 * Thumb Duel: Reflex Showdown — Native GAMEPAD.win Arcade Client
 *
 * Adapts C:\Users\ali\Downloads\thumb-duel.html to the platform architecture:
 * - Deterministic Mulberry32 round planning & scoring from `@crickiq/game-engine`
 * - Unified ear-safe AudioEngine (`adultSound`), `haptics`, and `juice`
 * - First-party `requestRewardedAd` shield revive (disabled on incoming rival seeds for fairness)
 * - Anti-cheat `startTrackedGameRun` + unified `reportGameScore` (Coins, Stars, Weekly XP, Google Sign-In)
 */

import {
  AUDIO_SETTINGS_EVENT,
  adultSound,
  buildThumbDuelShareText,
  buildThumbDuelShareUrl,
  computeThumbDuelAverageMs,
  computeThumbDuelScore,
  createThumbDuelRng,
  getThumbDuelRank,
  haptics,
  juice,
  parseThumbDuelChallengeParams,
  planThumbDuelRound,
} from '@crickiq/game-engine';
import { requestRewardedAd } from '../services/ad-network';
import { bindFullscreenButton } from '../services/fullscreen';
import { reportGameScore, startTrackedGameRun } from '../services/score-reporter';
import { mountDomStudioSlotHost } from '../services/studio-slot-runtime';
import { mountDomStandardHud } from '../components/hud/dom-standard-hud';

mountDomStudioSlotHost('thumb-duel', '/arcade/thumb-duel');

if (typeof window !== 'undefined') {
  const mountHud = () =>
    mountDomStandardHud({
      gameId: 'thumb-duel',
      backHref: '/arcade',
      primaryMetric: { label: 'Best', selector: '#best-ms' },
      secondaryMetric: { label: 'Lives', selector: '#lives-val' },
      menuSelectors: ['#btn-restart', '#btn-fullscreen'],
      settingsSelectors: ['#btn-sound'],
    });
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(mountHud, 0));
  } else {
    setTimeout(mountHud, 0);
  }
}

type GamePhase = 'IDLE' | 'WAITING' | 'FAKEOUT' | 'GO' | 'RESULT' | 'GAMEOVER';

class ThumbDuelApp {
  private arenaEl = document.getElementById('arena')!;
  private cardEl = document.getElementById('td-card')!;
  private circleEl = document.getElementById('target-circle')!;
  private titleEl = document.getElementById('prompt-title')!;
  private subEl = document.getElementById('prompt-sub')!;
  private streakEl = document.getElementById('streak-val')!;
  private bestMsEl = document.getElementById('best-ms')!;
  private livesEl = document.getElementById('lives-val')!;
  private bannerEl = document.getElementById('challenge-banner')!;
  private statsCardEl = document.getElementById('stats-card')!;
  private scoreBannerMount = document.getElementById('score-banner-mount')!;
  private soundIconEl = document.getElementById('sound-icon')!;

  private startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  private adReviveBtn = document.getElementById('ad-revive-btn') as HTMLButtonElement;
  private shareBtn = document.getElementById('share-btn') as HTMLButtonElement;
  private endActionRow = document.getElementById('end-action-row')!;
  private restartBtn = document.getElementById('restart-btn') as HTMLButtonElement;
  private newSeedBtn = document.getElementById('new-seed-btn') as HTMLButtonElement;

  private endStreakEl = document.getElementById('end-streak')!;
  private endAvgEl = document.getElementById('end-avg')!;
  private endScoreEl = document.getElementById('end-score')!;
  private endRankEl = document.getElementById('end-rank')!;

  private challenge = parseThumbDuelChallengeParams(
    typeof window !== 'undefined' ? window.location.search : ''
  );
  private seed: number = this.challenge.seed ?? this.generateRandomSeed();
  private rng = createThumbDuelRng(this.seed);

  private phase: GamePhase = 'IDLE';
  private streak = 0;
  private lives = 2;
  private adUsedThisRun = false;
  private reactionTimes: number[] = [];
  private greenTimestamp = 0;
  private roundTimer: number | null = null;
  private timeoutTimer: number | null = null;
  private runStartedAt = 0;
  private runEpoch = 0;

  constructor() {
    this.initBanner();
    this.bindEvents();
    this.updateSoundIcon();
    this.updateHUD();
  }

  private generateRandomSeed(): number {
    return 1000 + Math.floor(Math.random() * 990000);
  }

  private initBanner(): void {
    if (this.challenge.rivalMs !== null && this.challenge.rivalStreak !== null) {
      this.bannerEl.style.display = 'block';
      this.bannerEl.textContent = '';
      const strong = document.createElement('strong');
      strong.textContent = '⚔️ CHALLENGE: ';
      this.bannerEl.appendChild(strong);
      this.bannerEl.appendChild(
        document.createTextNode(
          `Beat ${this.challenge.rivalStreak} streak (${this.challenge.rivalMs}ms avg) on seed #${this.seed}!`
        )
      );
    }
  }

  private bindEvents(): void {
    const fsBtn = document.getElementById('btn-fullscreen') as HTMLButtonElement | null;
    if (fsBtn) {
      bindFullscreenButton(fsBtn, { targetEl: document.getElementById('td-shell') });
    }

    document.getElementById('btn-sound')?.addEventListener('click', () => {
      adultSound.setMuted(!adultSound.isMuted());
      this.updateSoundIcon();
    });

    window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
      this.updateSoundIcon();
    });

    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.startNewGame(false);
    });

    this.arenaEl.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement)?.closest('#score-banner-mount')) return;
      e.preventDefault();
      this.handleTapAction();
    });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if ((document.activeElement as HTMLElement)?.tagName === 'BUTTON') return;
        if (this.phase === 'IDLE' || this.phase === 'GAMEOVER') return;
        e.preventDefault();
        this.handleTapAction();
      }
    });

    this.startBtn.addEventListener('click', () => this.startNewGame(true));
    this.restartBtn.addEventListener('click', () => {
      this.startNewGame(this.challenge.seed !== null);
    });
    this.newSeedBtn.addEventListener('click', () => {
      this.challenge = { seed: null, rivalMs: null, rivalStreak: null };
      this.bannerEl.style.display = 'none';
      if (window.history?.replaceState) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      this.startNewGame(false);
    });

    this.adReviveBtn.addEventListener('click', () => void this.handleRewardedRevive());
    this.shareBtn.addEventListener('click', () => void this.handleCopyChallenge());
  }

  private handleTapAction(): void {
    if (this.phase === 'IDLE') {
      this.startNewGame(true);
      return;
    }
    if (this.phase === 'WAITING' || this.phase === 'FAKEOUT') {
      this.handleMistake('TOO EARLY! FLINCHED!');
      return;
    }
    if (this.phase === 'GO') {
      const rt = Math.max(40, Math.round(performance.now() - this.greenTimestamp));
      this.handleSuccess(rt);
    }
  }

  private updateSoundIcon(): void {
    this.soundIconEl.textContent = adultSound.isMuted() ? 'volume_off' : 'volume_up';
  }

  private updateHUD(): void {
    this.streakEl.textContent = String(this.streak);
    this.livesEl.textContent = this.lives > 0 ? '❤️'.repeat(this.lives) : '💀';
    const best = this.reactionTimes.length > 0 ? `${Math.min(...this.reactionTimes)}ms` : '--';
    this.bestMsEl.textContent = best;
  }

  private clearTimers(): void {
    if (this.roundTimer !== null) {
      window.clearTimeout(this.roundTimer);
      this.roundTimer = null;
    }
    if (this.timeoutTimer !== null) {
      window.clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
  }

  private startNewGame(keepSeed: boolean): void {
    this.clearTimers();
    if (!keepSeed && this.challenge.seed === null) {
      this.seed = this.generateRandomSeed();
    } else if (!keepSeed) {
      this.seed = this.generateRandomSeed();
    }
    this.rng = createThumbDuelRng(this.seed);
    this.streak = 0;
    this.lives = 2;
    this.adUsedThisRun = false;
    this.reactionTimes = [];
    this.runStartedAt = Date.now();
    this.runEpoch += 1;

    this.statsCardEl.classList.add('hidden');
    this.scoreBannerMount.innerHTML = '';
    this.startBtn.classList.add('hidden');
    this.adReviveBtn.classList.add('hidden');
    this.shareBtn.classList.add('hidden');
    this.endActionRow.classList.add('hidden');
    this.newSeedBtn.classList.add('hidden');
    this.updateHUD();

    void startTrackedGameRun('thumb-duel', 'arcade');
    this.nextRound();
  }

  private nextRound(): void {
    this.clearTimers();
    this.phase = 'WAITING';
    this.arenaEl.style.backgroundColor = '#0B1120';
    this.arenaEl.style.borderColor = 'rgba(255, 255, 255, 0.08)';
    this.circleEl.style.backgroundColor = '#334155';
    this.circleEl.style.boxShadow = '0 0 36px rgba(0, 0, 0, 0.45)';
    this.circleEl.textContent = '👀';
    this.titleEl.textContent = this.streak === 0 ? 'WAIT FOR GREEN...' : `STREAK ${this.streak}! HOLD...`;
    this.subEl.textContent =
      this.streak >= 2 ? 'Watch out for sneaky fake-outs!' : 'Steady thumb. Do not flinch early.';

    const plan = planThumbDuelRound(this.streak, this.rng);

    if (plan.hasFakeout && plan.decoy) {
      const decoy = plan.decoy;
      this.roundTimer = window.setTimeout(() => {
        this.triggerFakeout(decoy, plan.postFakeDelayMs, plan.maxWindowMs);
      }, plan.waitDelayMs);
    } else {
      this.roundTimer = window.setTimeout(() => {
        this.triggerGreen(plan.maxWindowMs);
      }, plan.waitDelayMs);
    }
  }

  private triggerFakeout(
    decoy: { color: string; icon: string; text: string },
    postFakeDelayMs: number,
    maxWindowMs: number
  ): void {
    this.phase = 'FAKEOUT';
    this.circleEl.style.backgroundColor = decoy.color;
    this.circleEl.style.boxShadow = `0 0 38px ${decoy.color}88`;
    this.circleEl.textContent = decoy.icon;
    this.titleEl.textContent = decoy.text;
    this.subEl.textContent = 'Trap active — keep waiting!';
    adultSound.playStep(1);
    haptics.step();

    this.roundTimer = window.setTimeout(() => {
      this.triggerGreen(maxWindowMs);
    }, postFakeDelayMs);
  }

  private triggerGreen(maxWindowMs: number): void {
    this.phase = 'GO';
    this.greenTimestamp = performance.now();
    this.arenaEl.style.backgroundColor = 'rgba(34, 197, 94, 0.16)';
    this.arenaEl.style.borderColor = 'rgba(34, 197, 94, 0.65)';
    this.circleEl.style.backgroundColor = '#22C55E';
    this.circleEl.style.boxShadow = '0 0 46px rgba(34, 197, 94, 0.75)';
    this.circleEl.textContent = 'TAP!';
    this.titleEl.textContent = 'GO! TAP NOW!';
    this.subEl.textContent = '';
    adultSound.playStep(5);

    this.timeoutTimer = window.setTimeout(() => {
      if (this.phase === 'GO') {
        this.handleMistake('TOO SLOW!');
      }
    }, maxWindowMs);
  }

  private handleSuccess(rt: number): void {
    this.clearTimers();
    this.phase = 'RESULT';
    this.reactionTimes.push(rt);
    this.streak += 1;
    this.updateHUD();

    this.arenaEl.style.backgroundColor = '#0B1120';
    this.arenaEl.style.borderColor = 'rgba(6, 182, 212, 0.5)';
    this.circleEl.style.backgroundColor = '#06B6D4';
    this.circleEl.style.boxShadow = '0 0 40px rgba(6, 182, 212, 0.65)';
    this.circleEl.textContent = rt < 210 ? '⚡' : '🔥';
    this.titleEl.textContent = `${rt} ms!`;
    this.subEl.textContent =
      rt < 210 ? 'INSANE REFLEX! Speeding up...' : 'Clean hit! Stay locked in...';

    adultSound.playMatch();
    haptics.checkpoint();

    this.roundTimer = window.setTimeout(() => {
      this.nextRound();
    }, 850);
  }

  private handleMistake(reason: string): void {
    this.clearTimers();
    this.lives -= 1;
    this.updateHUD();
    juice.shake(this.cardEl, 0.65);
    adultSound.playMismatch();
    haptics.error();

    this.arenaEl.style.backgroundColor = 'rgba(239, 68, 68, 0.18)';
    this.arenaEl.style.borderColor = 'rgba(239, 68, 68, 0.6)';
    this.circleEl.style.backgroundColor = '#EF4444';
    this.circleEl.style.boxShadow = '0 0 38px rgba(239, 68, 68, 0.65)';
    this.circleEl.textContent = '💥';
    this.titleEl.textContent = reason;

    if (this.lives > 0) {
      this.phase = 'RESULT';
      this.subEl.textContent = '1 heart left! Keep your cool...';
      this.roundTimer = window.setTimeout(() => {
        this.nextRound();
      }, 1100);
    } else {
      this.endGame();
    }
  }

  private endGame(): void {
    this.phase = 'GAMEOVER';
    const avg = computeThumbDuelAverageMs(this.reactionTimes);
    const score = computeThumbDuelScore(this.streak, this.reactionTimes);
    const rank = getThumbDuelRank(avg, this.streak);

    const beatRival =
      this.challenge.rivalStreak !== null &&
      (this.streak > this.challenge.rivalStreak ||
        (this.streak === this.challenge.rivalStreak &&
          avg > 0 &&
          this.challenge.rivalMs !== null &&
          avg < this.challenge.rivalMs));

    if (beatRival || this.streak >= 6) {
      adultSound.playVictory();
      haptics.victory();
      juice.celebrate(this.arenaEl);
    }

    this.subEl.textContent =
      this.challenge.rivalStreak !== null
        ? beatRival
          ? '🏆 YOU BEAT THE RIVAL SEED!'
          : '💀 Rival still holds this seed — try again or deal a fresh seed!'
        : 'Copy your challenge link to duel a friend on this exact pattern!';

    this.endStreakEl.textContent = String(this.streak);
    this.endAvgEl.textContent = avg > 0 ? `${avg} ms` : 'N/A';
    this.endScoreEl.textContent = String(score);
    this.endRankEl.textContent = rank;
    this.statsCardEl.classList.remove('hidden');

    // Rewarded shield revive is only allowed in unseeded standard runs (preserves duel fairness)
    if (!this.adUsedThisRun && this.streak >= 2 && this.challenge.seed === null) {
      this.adReviveBtn.classList.remove('hidden');
    } else {
      this.adReviveBtn.classList.add('hidden');
    }

    this.shareBtn.classList.remove('hidden');
    this.endActionRow.classList.remove('hidden');
    if (this.challenge.seed !== null) {
      this.newSeedBtn.classList.remove('hidden');
    }

    if (score > 0) {
      const durationSeconds = Math.max(
        2,
        Math.round((Date.now() - this.runStartedAt) / 1000)
      );
      void reportGameScore({
        gameId: 'thumb-duel',
        rawScore: score,
        won: this.streak >= 3,
        mode: 'arcade',
        durationSeconds,
        idempotencyKey: `thumb-duel:${this.seed}:${this.runEpoch}:${this.adUsedThisRun ? 'revive' : 'main'}`,
        mountEl: this.scoreBannerMount,
      });
    }
  }

  private async handleRewardedRevive(): Promise<void> {
    this.adReviveBtn.disabled = true;
    this.adReviveBtn.textContent = '⏳ Loading Shield Ad...';
    const result = await requestRewardedAd(
      'rewarded_revive',
      'Thumb Duel Shield',
      '+1 Heart (Keep Your Streak)',
      3
    );
    this.adReviveBtn.disabled = false;
    this.adReviveBtn.textContent = '🎬 Watch Ad for +1 Shield (Keep Streak)';

    if (!result.completed) {
      return;
    }

    this.adUsedThisRun = true;
    this.lives = 1;
    this.updateHUD();
    this.scoreBannerMount.innerHTML = '';
    this.adReviveBtn.classList.add('hidden');
    this.shareBtn.classList.add('hidden');
    this.endActionRow.classList.add('hidden');
    this.statsCardEl.classList.add('hidden');
    adultSound.playMatch();
    this.nextRound();
  }

  private async handleCopyChallenge(): Promise<void> {
    const avg = computeThumbDuelAverageMs(this.reactionTimes);
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}/arcade/thumb-duel`
        : 'https://play.gamepad.win/arcade/thumb-duel';
    const url = buildThumbDuelShareUrl(base, this.seed, this.streak, avg);
    const shareText = buildThumbDuelShareText(url, this.streak, avg);

    try {
      await navigator.clipboard.writeText(shareText);
      this.shareBtn.textContent = '✅ Challenge Copied! Paste to Friend';
      window.setTimeout(() => {
        this.shareBtn.textContent = '📲 Copy Challenge Link';
      }, 2500);
    } catch {
      window.prompt('Copy and send this challenge link:', shareText);
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    new ThumbDuelApp();
  });
}
